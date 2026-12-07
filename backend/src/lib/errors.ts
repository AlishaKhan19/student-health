import type { NextFunction, Request, RequestHandler, Response } from 'express';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'INTERNAL';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: ErrorCode = 'BAD_REQUEST',
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };

export function send<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data });
}

/** Maps common PostgREST/Postgres failures to friendly API errors. */
export function fromDbError(error: { code?: string; message?: string } | null): ApiError | null {
  if (!error) return null;
  if (error.code === '23505') {
    return new ApiError(409, 'That record already exists.', 'CONFLICT');
  }
  if (error.code === '23503') {
    return new ApiError(400, 'Related record does not exist.', 'BAD_REQUEST');
  }
  if (error.code === 'PGRST116') {
    return new ApiError(404, 'Record not found.', 'NOT_FOUND');
  }
  return new ApiError(500, error.message ?? 'Database error', 'INTERNAL');
}
