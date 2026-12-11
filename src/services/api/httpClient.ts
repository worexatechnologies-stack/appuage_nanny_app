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
        credentials: 'omit',
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      const payload = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        const msg = extractErrorMessage(payload);
        if (response.status === 401) {
          throw new PartnerApiError(
            'UNAUTHORIZED',
            msg ||
              'Invalid or expired verification code. Please check the code or resend OTP.',
            { status: 401 },
          );
        }
        if (response.status === 403) {
          throw new PartnerApiError(
            'FORBIDDEN_ROLE',
            msg || `Access denied (${path}). Please contact support.`,
            { status: 403 },
          );
        }
        if (response.status === 429) {
          const retryAfterSeconds = parseRetryAfterSeconds(
            response.headers?.get?.('retry-after'),
            payload,
          );
          throw new PartnerApiError(
            'RATE_LIMITED',
            msg ||
              (retryAfterSeconds
                ? `Too many attempts. Please wait ${retryAfterSeconds} seconds before trying again.`
                : 'Too many attempts. Please wait a minute before trying again.'),
            { status: 429, retryable: true, retryAfterSeconds },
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
          if (
            path.includes('booking') ||
            reason === 'STALE_BOOKING_CONFLICT'
          ) {
            throw new PartnerApiError(
              'STALE_BOOKING_CONFLICT',
              msg || 'This booking changed on the server. Refreshing latest status.',
              { status: 409, retryable: true },
            );
          }
          throw new PartnerApiError(
            'CONFLICT',
            msg ||
              'An account with this phone number or email already exists. Please sign in instead.',
            { status: 409 },
          );
        }
        if (response.status === 422 || response.status === 400) {
          const fieldErrors = extractFieldErrors(payload);
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            msg || 'Please review the submitted details and try again.',
            { status: response.status, fieldErrors },
          );
        }
        throw new PartnerApiError(
          'SERVER_ERROR',
          msg || `Server returned status ${response.status}.`,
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
        credentials: 'omit',
        body: formData,
        signal: controller.signal,
      });

      const text = await response.text();
      const payload = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        const msg = extractErrorMessage(payload);
        if (response.status === 401) {
          throw new PartnerApiError(
            'UNAUTHORIZED',
            msg || 'Session expired. Please sign in again.',
            { status: 401 },
          );
        }
        if (response.status === 403) {
          throw new PartnerApiError(
            'FORBIDDEN_ROLE',
            msg || `Access denied (${path}). Please contact support.`,
            { status: 403 },
          );
        }
        if (response.status === 409) {
          throw new PartnerApiError(
            'CONFLICT',
            msg ||
              'An account with this phone number or email already exists. Please sign in instead.',
            { status: 409 },
          );
        }
        if (response.status === 429) {
          const retryAfterSeconds = parseRetryAfterSeconds(
            response.headers?.get?.('retry-after'),
            payload,
          );
          throw new PartnerApiError(
            'RATE_LIMITED',
            msg || 'Too many attempts. Please wait before trying again.',
            { status: 429, retryable: true, retryAfterSeconds },
          );
        }
        if (response.status === 413) {
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            'File is too large for upload. Please choose a smaller file.',
            { status: 413 },
          );
        }
        if (response.status === 400 || response.status === 422) {
          throw new PartnerApiError(
            'VALIDATION_ERROR',
            msg || 'Please review the submitted files and details and try again.',
            { status: response.status, fieldErrors: extractFieldErrors(payload) },
          );
        }
        throw new PartnerApiError(
          'SERVER_ERROR',
          msg || 'Unable to upload right now. Please try again.',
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

export function parseRetryAfterSeconds(
  headerValue: string | null | undefined,
  payload?: unknown,
): number | undefined {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const bodyRetry =
      typeof obj.retryAfterSeconds === 'number'
        ? obj.retryAfterSeconds
        : typeof obj.retryAfter === 'number'
          ? obj.retryAfter
          : undefined;
    if (bodyRetry !== undefined && Number.isFinite(bodyRetry) && bodyRetry > 0) {
      return Math.ceil(bodyRetry);
    }
  }
  if (!headerValue) {
    return undefined;
  }
  const numeric = Number(headerValue.trim());
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    return diff > 0 ? diff : undefined;
  }
  return undefined;
}

export function extractFieldErrors(
  payload: unknown,
): Record<string, string> | undefined {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }
  const obj = payload as Record<string, unknown>;
  if (
    obj.fieldErrors &&
    typeof obj.fieldErrors === 'object' &&
    !Array.isArray(obj.fieldErrors)
  ) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(
      obj.fieldErrors as Record<string, unknown>,
    )) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim();
      } else if (Array.isArray(v) && typeof v[0] === 'string') {
        out[k] = v[0].trim();
      }
    }
    if (Object.keys(out).length > 0) {
      return out;
    }
  }
  return undefined;
}

export function extractErrorMessage(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }
  const obj = payload as Record<string, unknown>;
  const candidates = [obj.message, obj.detail, obj.error];
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.trim()) {
      return cand.trim();
    }
    if (Array.isArray(cand)) {
      const joined = cand
        .map(item => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
        .join('. ');
      if (joined) {
        return joined;
      }
    }
  }
  return undefined;
}
