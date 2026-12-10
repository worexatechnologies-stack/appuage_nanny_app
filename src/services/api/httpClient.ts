import { PARTNER_ENV_CONFIG } from './config';
import { PartnerApiError } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  idempotencyKey?: string;
  timeoutMs?: number;
}

/**
 * Typed HTTP transport for Appuge Partner APIs when a live backend URL is configured.
 * Enforces role tokens, idempotency keys for booking mutations, and structured conflict errors.
 */
export class PartnerHttpClient {
  private readonly baseUrl: string | null;
  private readonly defaultTimeoutMs: number;

  constructor(
    baseUrl: string | null = PARTNER_ENV_CONFIG.apiBaseUrl,
    defaultTimeoutMs: number = PARTNER_ENV_CONFIG.requestTimeoutMs,
  ) {
    this.baseUrl = baseUrl ? baseUrl.replace(/\/+$/, '') : null;
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  public async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    if (!this.baseUrl) {
      throw new PartnerApiError(
        'BACKEND_NOT_CONFIGURED',
        'Appuge Partner live API URL is not configured in this environment.',
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? this.defaultTimeoutMs,
    );

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Appuge-Client': 'AppugeNannyPartner',
    };

    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.idempotencyKey) {
      headers['X-Idempotency-Key'] = options.idempotencyKey;
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      const payload = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        if (response.status === 401) {
          throw new PartnerApiError(
            'UNAUTHORIZED',
            payload?.message ||
              'Invalid or expired verification code. Please check the code or resend OTP.',
            { status: 401 },
          );
        }
        if (response.status === 403) {
          throw new PartnerApiError(
            'FORBIDDEN_ROLE',
            payload?.message ||
              'This account is suspended or not authorized as an Appuge Nanny Partner. Please contact support.',
            { status: 403 },
          );
        }
        if (response.status === 429) {
          throw new PartnerApiError(
            'RATE_LIMITED',
            payload?.message ||
              'Too many attempts. Please wait a minute before trying again.',
            { status: 429, retryable: true },
          );
        }
        if (response.status === 409) {
          const reason = payload?.code;
          if (reason === 'ALREADY_CLAIMED') {
            throw new PartnerApiError(
              'ALREADY_CLAIMED',
              'Another verified partner has just accepted this request.',
              { status: 409 },
            );
          }
          if (reason === 'REQUEST_EXPIRED') {
            throw new PartnerApiError(
              'REQUEST_EXPIRED',
              'The response window for this booking request has expired.',
              { status: 409 },
            );
          }
          throw new PartnerApiError(
            'STALE_BOOKING_CONFLICT',
            payload?.message || 'This booking changed on the server. Refreshing latest status.',
            { status: 409, retryable: true },
          );
        }
        if (response.status === 422 || response.status === 400) {
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            payload?.message || 'Please review the submitted details and try again.',
            { status: response.status },
          );
        }
        throw new PartnerApiError(
          'SERVER_ERROR',
          payload?.message || `Server returned status ${response.status}.`,
          { status: response.status, retryable: response.status >= 500 },
        );
      }

      return payload as T;
    } catch (error: unknown) {
      if (error instanceof PartnerApiError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new PartnerApiError(
          'TIMEOUT',
          'Connection timed out. Check your mobile network and retry.',
          { retryable: true },
        );
      }
      throw new PartnerApiError(
        'NETWORK_OFFLINE',
        'Unable to reach Appuge Care servers. Check your internet connection.',
        { retryable: true },
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  public async uploadFormData<T>(
    path: string,
    formData: FormData,
    options: { token?: string | null; timeoutMs?: number } = {},
  ): Promise<T> {
    if (!this.baseUrl) {
      throw new PartnerApiError(
        'BACKEND_NOT_CONFIGURED',
        'Appuge Partner live API URL is not configured in this environment.',
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? Math.max(this.defaultTimeoutMs, 30000),
    );

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Appuge-Client': 'AppugeNannyPartner',
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal,
      });

      const text = await response.text();
      const payload = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        if (response.status === 401) {
          throw new PartnerApiError(
            'UNAUTHORIZED',
            payload?.message || 'Session expired. Please sign in again.',
            { status: 401 },
          );
        }
        if (response.status === 413) {
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            'Image is too large for upload. Please choose a smaller photo.',
            { status: 413 },
          );
        }
        throw new PartnerApiError(
          'SERVER_ERROR',
          payload?.message || 'Unable to upload photo right now. Please try again.',
          { status: response.status, retryable: response.status >= 500 },
        );
      }

      return (payload ?? ({} as T)) as T;
    } catch (err) {
      if (err instanceof PartnerApiError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new PartnerApiError(
          'TIMEOUT',
          'Photo upload timed out. Check your connection and try again.',
          { retryable: true },
        );
      }
      throw new PartnerApiError(
        'NETWORK_OFFLINE',
        'Unable to reach Appuge Care servers. Check your internet connection.',
        { retryable: true },
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}

function safeJsonParse(raw: string): Record<string, any> | null {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
