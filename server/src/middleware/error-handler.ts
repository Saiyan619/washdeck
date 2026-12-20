import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, type ErrorResponse } from '../lib/errors.js';

function send(res: Response, status: number, error: ErrorResponse['error']) {
  const body: ErrorResponse = { error };
  res.status(status).json(body);
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  send(res, 404, { code: 'NOT_FOUND', message: 'Route not found' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return send(res, err.status, { code: err.code, message: err.message });
  }

  if (err instanceof ZodError) {
    return send(res, 400, {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  // Express's own errors: malformed JSON, a body that is too large, or a malformed URL.
  if ((err?.expose === true || err instanceof URIError) && err.status >= 400 && err.status < 500) {
    return send(res, err.status, { code: 'BAD_REQUEST', message: 'Could not read the request' });
  }

  console.error(err);
  send(res, 500, { code: 'INTERNAL_ERROR', message: 'Something went wrong' });
};
