export type PartnerApiErrorCode =
  | 'NETWORK_OFFLINE'
  | 'TIMEOUT'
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
  public readonly status?: number;
  public readonly retryable: boolean;
  public readonly retryAfterSeconds?: number;
  public readonly fieldErrors?: Record<string, string>;
  public readonly ignoredFields?: string[];

  constructor(
    code: PartnerApiErrorCode,
    message: string,
    options?: {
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
    this.status = options?.status;
    this.retryable = options?.retryable ?? false;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.fieldErrors = options?.fieldErrors;
    this.ignoredFields = options?.ignoredFields;
  }
}
