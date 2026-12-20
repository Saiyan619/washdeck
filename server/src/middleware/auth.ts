import { getAuth } from '@clerk/express';
import { eq } from 'drizzle-orm';
import type { Request, RequestHandler } from 'express';
import { db } from '../db/index.js';
import { users, type Role, type User } from '../db/schema.js';
import { AppError } from '../lib/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export async function findOrCreateUser(clerkId: string): Promise<User> {
  const [existing] = await db.select().from(users).where(eq(users.clerkId, clerkId));
  if (existing) return existing;

  // Two first requests can arrive together. The no-op update makes both get the same row back.
  const [user] = await db
    .insert(users)
    .values({ clerkId })
    .onConflictDoUpdate({ target: users.clerkId, set: { clerkId } })
    .returning();
  return user!;
}

// Needs clerkMiddleware() to have run first. The role comes from our database, never the client.
export const requireUser: RequestHandler = async (req, _res, next) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) throw new AppError(401, 'UNAUTHORIZED', 'You need to sign in first');

  req.user = await findOrCreateUser(clerkId);
  next();
};

// Use after requireUser.
export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    const { role } = currentUser(req);
    if (!role || !allowed.includes(role)) {
      throw new AppError(403, 'FORBIDDEN', 'Your account cannot do this');
    }
    next();
  };
}

export function currentUser(req: Request): User {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'You need to sign in first');
  return req.user;
}
