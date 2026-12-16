import { PARTNER_ENV_CONFIG } from './config';
import { PartnerApiError, sanitizeBackendErrorMessage } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  idempotencyKey?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Typed HTTP transport for Appuge Partner APIs when a live backend URL is configured.
 * Enforces role tokens, originless mobile headers, idempotency keys, and safe normalized errors.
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
    if (options.signal?.aborted) {
      throw new PartnerApiError('REQUEST_ABORTED', 'Request was cancelled.', {
        retryable: false,
      });
    }

    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener?.('abort', onExternalAbort);
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? this.defaultTimeoutMs);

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
        throw buildHttpError(
          response,
          payload,
          path,
          'Service is temporarily unavailable. Please try again shortly.',
        );
      }

      return payload as T;
    } catch (error: unknown) {
      if (error instanceof PartnerApiError) {
        throw error;
      }
      if (options.signal?.aborted) {
        throw new PartnerApiError('REQUEST_ABORTED', 'Request was cancelled.', {
          retryable: false,
        });
      }
      if (
        timedOut ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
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
      options.signal?.removeEventListener?.('abort', onExternalAbort);
    }
  }

  public async uploadFormData<T>(
    path: string,
    formData: FormData,
    options: { token?: string | null; timeoutMs?: number; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (!this.baseUrl) {
      throw new PartnerApiError(
        'BACKEND_NOT_CONFIGURED',
        'Appuge Partner live API URL is not configured in this environment.',
      );
    }
    if (options.signal?.aborted) {
      throw new PartnerApiError('REQUEST_ABORTED', 'Request was cancelled.', {
        retryable: false,
      });
    }

    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener?.('abort', onExternalAbort);
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? Math.max(this.defaultTimeoutMs, 30000));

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
        throw buildHttpError(
          response,
          payload,
          path,
          'Unable to upload right now. Please try again.',
        );
      }

      return (payload ?? ({} as T)) as T;
    } catch (err) {
      if (err instanceof PartnerApiError) {
        throw err;
      }
      if (options.signal?.aborted) {
        throw new PartnerApiError('REQUEST_ABORTED', 'Request was cancelled.', {
          retryable: false,
        });
      }
      if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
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
      options.signal?.removeEventListener?.('abort', onExternalAbort);
    }
  }
}

function extractRequestId(
  response: Response,
  payload: Record<string, any> | null,
): string | undefined {
  const headerId =
    response.headers?.get?.('x-request-id') ||
    response.headers?.get?.('x-correlation-id');
  if (typeof headerId === 'string' && headerId.trim()) {
    return headerId.trim();
  }
  const bodyId = payload?.requestId ?? payload?.correlationId;
  if (typeof bodyId === 'string' && bodyId.trim()) {
    return bodyId.trim();
  }
  return undefined;
}

function buildHttpError(
  response: Response,
  payload: Record<string, any> | null,
  path: string,
  serverFallbackMessage: string,
): PartnerApiError {
  const rawMsg = extractErrorMessage(payload);
  const backendCode =
    payload && typeof payload.code === 'string' && payload.code.trim()
      ? payload.code.trim()
      : undefined;
  const requestId = extractRequestId(response, payload);
  const isOtpEndpoint = path.includes('/otp/');
  const isLoginEndpoint = path.includes('/login');

  if (response.status === 401) {
    const fallback401 = isOtpEndpoint
      ? 'Invalid or expired verification code. Please check the code or resend OTP.'
      : isLoginEndpoint
        ? 'Invalid phone/email or password.'
        : 'Session expired. Please sign in again.';
    return new PartnerApiError(
      'UNAUTHORIZED',
      sanitizeBackendErrorMessage({
        rawMessage: rawMsg,
        fallback: fallback401,
        status: 401,
        backendCode,
        requestId,
        isOtpEndpoint,
      }),
      { status: 401, backendCode, requestId },
    );
  }

  if (response.status === 403) {
    return new PartnerApiError(
      'FORBIDDEN_ROLE',
      sanitizeBackendErrorMessage({
        rawMessage: rawMsg,
        fallback: 'Access denied. Please contact support.',
        status: 403,
        backendCode,
        requestId,
        isOtpEndpoint,
      }),
      { status: 403, backendCode, requestId },
    );
  }

  if (response.status === 429) {
    const retryAfterSeconds = parseRetryAfterSeconds(
      response.headers?.get?.('retry-after'),
      payload,
    );
    return new PartnerApiError(
      'RATE_LIMITED',
      sanitizeBackendErrorMessage({
        rawMessage: rawMsg,
        fallback: retryAfterSeconds
          ? `Too many attempts. Please wait ${retryAfterSeconds} seconds before trying again.`
          : 'Too many attempts. Please wait a minute before trying again.',
        status: 429,
        backendCode,
        requestId,
        retryAfterSeconds,
        isOtpEndpoint,
      }),
      {
        status: 429,
        backendCode,
        requestId,
        retryable: true,
        retryAfterSeconds,
      },
    );
  }

  if (response.status === 409) {
    if (backendCode === 'ALREADY_CLAIMED') {
      return new PartnerApiError(
        'ALREADY_CLAIMED',
        'Another verified partner has just accepted this request.',
        { status: 409, backendCode, requestId },
      );
    }
    if (backendCode === 'REQUEST_EXPIRED') {
      return new PartnerApiError(
        'REQUEST_EXPIRED',
        'The response window for this booking request has expired.',
        { status: 409, backendCode, requestId },
      );
    }
    if (path.includes('booking') || backendCode === 'STALE_BOOKING_CONFLICT') {
      return new PartnerApiError(
        'STALE_BOOKING_CONFLICT',
        sanitizeBackendErrorMessage({
          rawMessage: rawMsg,
          fallback: 'This booking changed on the server. Refreshing latest status.',
          status: 409,
          backendCode,
          requestId,
        }),
        { status: 409, backendCode, requestId, retryable: true },
      );
    }
    return new PartnerApiError(
      'CONFLICT',
      sanitizeBackendErrorMessage({
        rawMessage: rawMsg,
        fallback:
          'An account with this phone number or email already exists. Please sign in instead.',
        status: 409,
        backendCode,
        requestId,
      }),
      { status: 409, backendCode, requestId },
    );
  }

  if (response.status === 413) {
    return new PartnerApiError(
      'VALIDATION_ERROR',
      'File is too large for upload. Please choose a smaller file.',
      { status: 413, backendCode, requestId },
    );
  }

  if (response.status === 422 || response.status === 400) {
    const fieldErrors = extractFieldErrors(payload);
    return new PartnerApiError(
      'VALIDATION_ERROR',
      sanitizeBackendErrorMessage({
        rawMessage: rawMsg,
        fallback: 'Please review the submitted details and try again.',
        status: response.status,
        backendCode,
        requestId,
        isOtpEndpoint,
      }),
      { status: response.status, backendCode, requestId, fieldErrors },
    );
  }

  return new PartnerApiError(
    'SERVER_ERROR',
    sanitizeBackendErrorMessage({
      rawMessage: rawMsg,
      fallback: serverFallbackMessage,
      status: response.status,
      backendCode,
      requestId,
      isOtpEndpoint,
    }),
    {
      status: response.status,
      backendCode,
      requestId,
      retryable: response.status >= 500,
    },
  );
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
