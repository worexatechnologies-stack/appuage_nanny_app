export type PartnerApiErrorCode =
  | 'NETWORK_OFFLINE'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN_ROLE'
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
  public readonly status?: number;
  public readonly retryable: boolean;

  constructor(
    code: PartnerApiErrorCode,
    message: string,
    options?: { status?: number; retryable?: boolean },
  ) {
    super(message);
    this.name = 'PartnerApiError';
    this.code = code;
    this.status = options?.status;
    this.retryable = options?.retryable ?? false;
  }
}
