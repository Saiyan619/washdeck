// Uses the database in .env. Clerk is faked; the rows created here are deleted at the end.
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq, inArray } from 'drizzle-orm';
import express from 'express';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { startTestServer } from './test-helpers.js';

const updateUserMetadata = vi.hoisted(() => vi.fn());

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: (req: express.Request) => ({ userId: req.get('x-test-clerk-id') ?? null }),
  clerkClient: { users: { updateUserMetadata } },
}));

const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/index.js');
const { users } = await import('../src/db/schema.js');
const { requireRole, requireUser } = await import('../src/middleware/auth.js');
const { errorHandler } = await import('../src/middleware/error-handler.js');

const createdIds: string[] = [];
let server: Server;
let url: string;

function newClerkId() {
  const id = `test_${randomUUID()}`;
  createdIds.push(id);
  return id;
}

function request(path: string, clerkId?: string, body?: unknown) {
  return fetch(`${url}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(clerkId && { 'x-test-clerk-id': clerkId }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeAll(async () => {
  const root = express();
  root.get('/shop-only', requireUser, requireRole('shop_owner'), (_req, res) => {
    res.json({ ok: true });
  });
  root.use('/shop-only', errorHandler);
  root.use(app);
  server = await startTestServer(root);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  updateUserMetadata.mockReset().mockResolvedValue({});
});

afterAll(async () => {
  server.close();
  if (createdIds.length) await db.delete(users).where(inArray(users.clerkId, createdIds));
  await pool.end();
});

test('signed-out requests get 401', async () => {
  expect((await request('/me')).status).toBe(401);
  expect((await request('/me/role', undefined, { role: 'customer' })).status).toBe(401);
  expect((await request('/shop-only')).status).toBe(401);
});

test('simultaneous first requests create one user with no role', async () => {
  const clerkId = newClerkId();
  const responses = await Promise.all([1, 2, 3, 4].map(() => request('/me', clerkId)));
  expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200]);
  expect(await responses[0]!.json()).toMatchObject({ role: null });
  expect(await db.select().from(users).where(eq(users.clerkId, clerkId))).toHaveLength(1);
});

test('a role is set once and a second attempt is rejected', async () => {
  const clerkId = newClerkId();
  const first = await request('/me/role', clerkId, { role: 'customer' });
  expect(first.status).toBe(200);
  expect(updateUserMetadata).toHaveBeenCalledWith(clerkId, {
    publicMetadata: { role: 'customer' },
  });

  expect((await request('/me/role', clerkId, { role: 'shop_owner' })).status).toBe(409);
  expect(updateUserMetadata).toHaveBeenCalledOnce();
  expect(await (await request('/me', clerkId)).json()).toMatchObject({ role: 'customer' });
});

test('only one of two simultaneous role choices wins', async () => {
  const clerkId = newClerkId();
  await request('/me', clerkId);
  const responses = await Promise.all([
    request('/me/role', clerkId, { role: 'customer' }),
    request('/me/role', clerkId, { role: 'shop_owner' }),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(updateUserMetadata).toHaveBeenCalledOnce();
});

test('an unknown role is rejected', async () => {
  const clerkId = newClerkId();
  expect((await request('/me/role', clerkId, { role: 'admin' })).status).toBe(400);
  expect(await (await request('/me', clerkId)).json()).toMatchObject({ role: null });
});

test('if Clerk fails, the role stays unset so the user can retry', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const clerkId = newClerkId();
  updateUserMetadata.mockRejectedValueOnce(new Error('Clerk is down'));
  expect((await request('/me/role', clerkId, { role: 'customer' })).status).toBe(500);
  expect(await (await request('/me', clerkId)).json()).toMatchObject({ role: null });
  expect((await request('/me/role', clerkId, { role: 'customer' })).status).toBe(200);
  log.mockRestore();
});

test('requireRole only lets the matching role through', async () => {
  const noRole = newClerkId();
  const customer = newClerkId();
  const owner = newClerkId();
  await request('/me/role', customer, { role: 'customer' });
  await request('/me/role', owner, { role: 'shop_owner' });

  expect((await request('/shop-only', noRole)).status).toBe(403);
  expect((await request('/shop-only', customer)).status).toBe(403);
  expect((await request('/shop-only', owner)).status).toBe(200);
});
