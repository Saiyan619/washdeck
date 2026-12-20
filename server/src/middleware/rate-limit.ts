import { getAuth } from '@clerk/express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';

type Options = { limit: number; windowMs: number; message: string };

// Counts per signed-in user, or per address when signed out. Needs clerkMiddleware() to have run.
// Counts live in memory, which suits a single server. More servers would need a shared store.
export function limitRequests({ limit, windowMs, message }: Options) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
    keyGenerator: (req) => getAuth(req).userId ?? ipKeyGenerator(req.ip ?? ''),
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
  });
}
