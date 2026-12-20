export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

// The one error shape every endpoint returns.
export type ErrorResponse = {
  error: {
    code: ErrorCode;
    message: string;
    details?: { path: string; message: string }[];
  };
};

// Throw this from any route; the error handler turns it into an ErrorResponse.
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
