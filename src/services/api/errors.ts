export type PartnerApiErrorCode =
  | 'NETWORK_OFFLINE'
  | 'TIMEOUT'
  | 'REQUEST_ABORTED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN_ROLE'
  | 'CONFLICT'
  | 'STALE_BOOKING_CONFLICT'
  | 'REQUEST_EXPIRED'
  | 'ALREADY_CLAIMED'
  | 'SCHEDULE_OVERLAP'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'BACKEND_NOT_CONFIGURED'
  | 'SERVER_ERROR';

export class PartnerApiError extends Error {
  public readonly code: PartnerApiErrorCode;
  public readonly backendCode?: string;
  public readonly requestId?: string;
  public readonly status?: number;
  public readonly retryable: boolean;
  public readonly retryAfterSeconds?: number;
  public readonly fieldErrors?: Record<string, string>;
  public readonly ignoredFields?: string[];

  constructor(
    code: PartnerApiErrorCode,
    message: string,
    options?: {
      backendCode?: string;
      requestId?: string;
      status?: number;
      retryable?: boolean;
      retryAfterSeconds?: number;
      fieldErrors?: Record<string, string>;
      ignoredFields?: string[];
    },
  ) {
    super(message);
    this.name = 'PartnerApiError';
    this.code = code;
    this.backendCode = options?.backendCode;
    this.requestId = options?.requestId;
    this.status = options?.status;
    this.retryable = options?.retryable ?? false;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.fieldErrors = options?.fieldErrors;
    this.ignoredFields = options?.ignoredFields;
  }
}

export const NANNY_NOT_APPROVED_MESSAGE =
  'Your nanny profile is not approved yet. You can continue checking your application status.';

export const APPROVED_RELOGIN_MESSAGE =
  'We could not finish activating your approved session. Please sign in again to continue.';

const UNSAFE_INTERNAL_ERROR_PATTERN =
  /could not load library|\.dll\b|\.so\b|application control policy|c:\\|\/program files\/|\bpostgresql\b|\bpg_trgm\b|\bsqlstate\b|syntax error at|\brelation\s+"|\bcolumn\s+"|\bprisma\b|\btypeorm\b|\bselect\s+.+\s+from\b|\binsert\s+into\b|\bupdate\s+.+\s+set\b|\bdelete\s+from\b|stack trace|\.ts:\d+|\.js:\d+|\bat\s+[a-z0-9_$.]+\s*\(|cloudflare|origin web server|<!doctype|<html|\bredis\b|\beconnrefused\b|\benotfound\b|\betimedout\b|socket hang up|jsonwebtoken|jwt malformed|jwt expired|secret_key|bearer\s+[a-z0-9\-_.]+/i;

export function sanitizeBackendErrorMessage(params: {
  rawMessage?: string | null;
  fallback: string;
  status?: number;
  backendCode?: string;
  requestId?: string;
  retryAfterSeconds?: number;
  isOtpEndpoint?: boolean;
}): string {
  const {
    rawMessage,
    fallback,
    status,
    backendCode,
    requestId,
    retryAfterSeconds,
    isOtpEndpoint,
  } = params;

  const codeUpper = (backendCode || '').trim().toUpperCase();
  const refSuffix = requestId ? ` (Ref: ${requestId})` : '';

  if (codeUpper === 'NANNY_PROFILE_NOT_APPROVED') {
    return NANNY_NOT_APPROVED_MESSAGE;
  }
  if (
    codeUpper === 'SESSION_EXPIRED' ||
    codeUpper === 'SESSION_REVOKED' ||
    codeUpper === 'REFRESH_TOKEN_EXPIRED' ||
    codeUpper === 'REFRESH_TOKEN_REVOKED' ||
    codeUpper === 'TOKEN_REVOKED'
  ) {
    return 'Your session has expired or was signed out. Please sign in again.';
  }
  if (codeUpper === 'ACCOUNT_SUSPENDED' || codeUpper === 'ACCOUNT_DEACTIVATED') {
    return 'This account is suspended or deactivated. Please contact Appuge Partner Support.';
  }
  if (codeUpper === 'ACCOUNT_REJECTED') {
    return 'Your nanny application was not approved. Open Verification Centre for details.';
  }
  if (codeUpper === 'INVALID_CREDENTIALS') {
    return 'Invalid phone/email or password.';
  }
  if (
    codeUpper === 'OTP_INVALID' ||
    codeUpper === 'INVALID_OTP' ||
    codeUpper === 'OTP_EXPIRED'
  ) {
    return 'Invalid or expired verification code. Please check your 6-digit code or tap Resend OTP.';
  }
  if (status === 429) {
    if (retryAfterSeconds && retryAfterSeconds > 0) {
      return `Too many attempts. Please wait ${retryAfterSeconds} seconds before trying again.`;
    }
    if (
      rawMessage &&
      !UNSAFE_INTERNAL_ERROR_PATTERN.test(rawMessage) &&
      rawMessage.length <= 160
    ) {
      return rawMessage.trim();
    }
    return 'Too many attempts. Please wait a minute before trying again.';
  }

  const trimmed = (rawMessage || '').trim();
  const isMisleadingThrottleOnNonOtp =
    !isOtpEndpoint &&
    Boolean(status && status >= 500) &&
    trimmed.toLowerCase().includes('cannot send a verification code');

  if (
    !trimmed ||
    UNSAFE_INTERNAL_ERROR_PATTERN.test(trimmed) ||
    isMisleadingThrottleOnNonOtp
  ) {
    return status && status >= 500 ? `${fallback}${refSuffix}` : fallback;
  }

  if (status && status >= 500) {
    return trimmed.length <= 140
      ? `${trimmed}${refSuffix}`
      : `${fallback}${refSuffix}`;
  }

  return trimmed;
}

export function getSafeErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (err instanceof PartnerApiError) {
    return sanitizeBackendErrorMessage({
      rawMessage: err.message,
      fallback,
      status: err.status,
      backendCode: err.backendCode,
      requestId: err.requestId,
      retryAfterSeconds: err.retryAfterSeconds,
    });
  }
  if (err instanceof Error) {
    return sanitizeBackendErrorMessage({
      rawMessage: err.message,
      fallback,
    });
  }
  if (typeof err === 'string') {
    return sanitizeBackendErrorMessage({
      rawMessage: err,
      fallback,
    });
  }
  return fallback;
}

export function isSessionRevokedOrExpiredError(err: unknown): boolean {
  if (!(err instanceof PartnerApiError)) {
    return false;
  }
  if (err.code === 'UNAUTHORIZED' || err.status === 401) {
    return true;
  }
  const codeUpper = (err.backendCode || '').trim().toUpperCase();
  return (
    codeUpper === 'SESSION_EXPIRED' ||
    codeUpper === 'SESSION_REVOKED' ||
    codeUpper === 'REFRESH_TOKEN_EXPIRED' ||
    codeUpper === 'REFRESH_TOKEN_REVOKED' ||
    codeUpper === 'TOKEN_REVOKED'
  );
}

export function isRecoverableNetworkError(err: unknown): boolean {
  if (!(err instanceof PartnerApiError)) {
    return false;
  }
  if (err.code === 'NETWORK_OFFLINE' || err.code === 'TIMEOUT') {
    return true;
  }
  return Boolean(
    err.code === 'SERVER_ERROR' &&
      (err.retryable || (typeof err.status === 'number' && err.status >= 500)),
  );
}

export function isOnboardingScopeError(err: unknown): boolean {
  if (!(err instanceof PartnerApiError) || err.code !== 'FORBIDDEN_ROLE') {
    return false;
  }
  if (err.backendCode === 'ONBOARDING_SESSION_LIMITED') {
    return true;
  }
  if (err.backendCode && err.backendCode !== 'ONBOARDING_SESSION_LIMITED') {
    return false;
  }
  const msg = err.message.toLowerCase();
  return (
    msg.includes('limited to nanny application review') ||
    msg.includes('application review and document updates')
  );
}

export function isNannyNotApprovedError(err: unknown): boolean {
  if (!(err instanceof PartnerApiError)) {
    return false;
  }
  if (err.backendCode === 'NANNY_PROFILE_NOT_APPROVED') {
    return true;
  }
  return err.message.toLowerCase().includes('not approved yet');
}
