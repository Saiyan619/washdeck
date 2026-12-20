import { clerkClient } from '@clerk/express';
import { and, eq, isNull } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { userRole, users, type User } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { phoneNumber, text } from '../lib/validation.js';
import { currentUser, requireRole, requireUser } from '../middleware/auth.js';

const roleBody = z.object({ role: z.enum(userRole.enumValues) });

const detailsBody = z.object({
  name: text(100).min(1, 'Enter your name'),
  phone: phoneNumber,
});

const toMe = ({ id, role, name, phone }: User) => ({ id, role, name, phone });

export const meRouter = Router();

meRouter.use(requireUser);

meRouter.get('/', (req, res) => {
  res.json(toMe(currentUser(req)));
});

// The name and phone number a shop needs to reach its customer.
meRouter.patch('/', requireRole('customer'), async (req, res) => {
  const details = detailsBody.parse(req.body);
  const [updated] = await db
    .update(users)
    .set(details)
    .where(eq(users.id, currentUser(req).id))
    .returning();
  res.json(toMe(updated!));
});

meRouter.post('/role', async (req, res) => {
  const { role } = roleBody.parse(req.body);
  const { id, clerkId } = currentUser(req);

  // "role IS NULL" lets only one request win. If Clerk fails, the transaction
  // rolls back, so the user can try again.
  const updated = await db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ role })
      .where(and(eq(users.id, id), isNull(users.role)))
      .returning();
    if (!user) throw new AppError(409, 'CONFLICT', 'Your role has already been set');

    await clerkClient.users.updateUserMetadata(clerkId, { publicMetadata: { role } });
    return user;
  });

  res.json(toMe(updated));
});
