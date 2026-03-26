/** Base class for all Cybership errors */
export class CybershipError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'CybershipError';
  }
}

/** Caller-provided input failed Zod validation */
export class ValidationError extends CybershipError {
  constructor(public readonly zodErrors: unknown) {
    super('Input validation failed', 'VALIDATION_ERROR', zodErrors);
    this.name = 'ValidationError';
  }
}

/** Carrier returned an HTTP error (4xx/5xx) */
export class CarrierApiError extends CybershipError {
  constructor(
    public readonly carrierId: string,
    public readonly statusCode: number,
    public readonly responseBody: unknown,
    message?: string,
  ) {
    super(
      message ?? `Carrier ${carrierId} returned HTTP ${statusCode}`,
      'CARRIER_API_ERROR',
    );
    this.name = 'CarrierApiError';
  }
}

/** Auth failure — bad credentials or token endpoint down */
export class AuthenticationError extends CybershipError {
  constructor(carrierId: string, cause?: unknown) {
    super(`Authentication failed for carrier ${carrierId}`, 'AUTH_ERROR', cause);
    this.name = 'AuthenticationError';
  }
}

/** HTTP 429 — rate limited by the carrier */
export class RateLimitError extends CarrierApiError {
  public readonly retryAfterMs?: number;

  constructor(carrierId: string, retryAfterMs?: number) {
    super(carrierId, 429, undefined, `Rate limited by ${carrierId}`);
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/** Request or connection timeout */
export class TimeoutError extends CybershipError {
  constructor(carrierId: string, timeoutMs: number) {
    super(
      `Request to ${carrierId} timed out after ${timeoutMs}ms`,
      'TIMEOUT_ERROR',
    );
    this.name = 'TimeoutError';
  }
}

/** Carrier returned data that doesn't match the expected schema */
export class MalformedResponseError extends CybershipError {
  constructor(carrierId: string, public readonly zodErrors: unknown) {
    super(
      `Malformed response from ${carrierId}`,
      'MALFORMED_RESPONSE',
      zodErrors,
    );
    this.name = 'MalformedResponseError';
  }
}

/** Carrier ID not found in the registry */
export class CarrierNotFoundError extends CybershipError {
  constructor(carrierId: string) {
    super(`Carrier "${carrierId}" is not registered`, 'CARRIER_NOT_FOUND');
    this.name = 'CarrierNotFoundError';
  }
}

/** Carrier exists but doesn't support the requested operation */
export class OperationNotSupportedError extends CybershipError {
  constructor(carrierId: string, operation: string) {
    super(
      `Carrier "${carrierId}" does not support operation "${operation}"`,
      'OPERATION_NOT_SUPPORTED',
    );
    this.name = 'OperationNotSupportedError';
  }
}

/** Carrier is already registered */
export class CarrierAlreadyRegisteredError extends CybershipError {
  constructor(carrierId: string) {
    super(
      `Carrier "${carrierId}" is already registered`,
      'CARRIER_ALREADY_REGISTERED',
    );
    this.name = 'CarrierAlreadyRegisteredError';
  }
}
