// Uses the database in .env. Clerk is faked; the rows created here are deleted at the end.
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq, inArray } from 'drizzle-orm';
import type { Request } from 'express';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { startTestServer } from './test-helpers.js';

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: (req: Request) => ({ userId: req.get('x-test-clerk-id') ?? null }),
  clerkClient: {},
}));

const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/index.js');
const { services, shops, users } = await import('../src/db/schema.js');

const ownerA = `test_${randomUUID()}`;
const ownerB = `test_${randomUUID()}`;
const ownerC = `test_${randomUUID()}`;
const customer = `test_${randomUUID()}`;
let userIds: string[] = [];
let server: Server;
let url: string;

const shopDetails = {
  name: 'Clean Co',
  phone: '+234 800 000 0000',
  address: '1 Test Street, Lagos',
  lat: 6.5244,
  lng: 3.3792,
};

function request(clerkId: string | null, method: string, path: string, body?: unknown) {
  return fetch(`${url}/my-shop${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(clerkId && { 'x-test-clerk-id': clerkId }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function addService(owner: string) {
  const res = await request(owner, 'POST', '/services', { name: 'Shirt', price: 50_000 });
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string };
}

beforeAll(async () => {
  const rows = await db
    .insert(users)
    .values([
      { clerkId: ownerA, role: 'shop_owner' },
      { clerkId: ownerB, role: 'shop_owner' },
      { clerkId: ownerC, role: 'shop_owner' },
      { clerkId: customer, role: 'customer' },
    ])
    .returning();
  userIds = rows.map((row) => row.id);
  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;

  for (const owner of [ownerA, ownerB]) {
    expect((await request(owner, 'POST', '', shopDetails)).status).toBe(201);
  }
});

afterAll(async () => {
  server?.close();
  if (userIds.length) {
    const ownShops = db.select({ id: shops.id }).from(shops).where(inArray(shops.ownerId, userIds));
    await db.delete(services).where(inArray(services.shopId, ownShops));
    await db.delete(shops).where(inArray(shops.ownerId, userIds));
    await db.delete(users).where(inArray(users.id, userIds));
  }
  await pool.end();
});

test('signed-out users and customers cannot use any shop route', async () => {
  const id = randomUUID();
  const routes: [string, string][] = [
    ['GET', ''],
    ['POST', ''],
    ['PATCH', ''],
    ['POST', '/services'],
    ['PATCH', `/services/${id}`],
    ['DELETE', `/services/${id}`],
  ];
  for (const [method, path] of routes) {
    expect((await request(null, method, path)).status).toBe(401);
    expect((await request(customer, method, path)).status).toBe(403);
  }
});

test('an owner gets one shop, even with simultaneous requests', async () => {
  expect((await request(ownerC, 'GET', '')).status).toBe(404);
  const responses = await Promise.all([1, 2, 3].map(() => request(ownerC, 'POST', '', shopDetails)));
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409, 409]);
});

test('editing a shop changes only the owner’s own shop', async () => {
  const other = (await (await request(ownerB, 'GET', '')).json()) as { id: string; ownerId: string };
  // The extra id and ownerId must be ignored.
  const res = await request(ownerA, 'PATCH', '', {
    name: 'New name',
    isOpen: false,
    openingHours: 'Mon to Sat, 8am to 6pm',
    id: other.id,
    ownerId: other.ownerId,
  });
  expect(res.status).toBe(200);
  expect(await (await request(ownerA, 'GET', '')).json()).toMatchObject({
    name: 'New name',
    isOpen: false,
    openingHours: 'Mon to Sat, 8am to 6pm',
  });
  expect(await (await request(ownerB, 'GET', '')).json()).toMatchObject(other);
});

test('an owner cannot change another shop’s service', async () => {
  const { id } = await addService(ownerA);
  expect((await request(ownerB, 'PATCH', `/services/${id}`, { price: 1 })).status).toBe(404);
  expect((await request(ownerB, 'DELETE', `/services/${id}`)).status).toBe(404);
  const [row] = await db.select().from(services).where(eq(services.id, id));
  expect(row).toMatchObject({ price: 50_000, isActive: true });
});

test('deleting a service hides it, and it can be shown again', async () => {
  const { id } = await addService(ownerA);
  expect((await request(ownerA, 'DELETE', `/services/${id}`)).status).toBe(204);
  const [row] = await db.select().from(services).where(eq(services.id, id));
  expect(row?.isActive).toBe(false);
  const res = await request(ownerA, 'PATCH', `/services/${id}`, { isActive: true, price: 60_000 });
  expect(await res.json()).toMatchObject({ isActive: true, price: 60_000 });
});

test('invalid input is rejected', async () => {
  expect((await request(ownerA, 'PATCH', '', { lat: 91 })).status).toBe(400);
  expect((await request(ownerA, 'PATCH', '', { unknown: 1 })).status).toBe(400);
  expect((await request(ownerA, 'PATCH', '/services/not-a-uuid', { price: 1 })).status).toBe(400);
  for (const price of [0, -5, 10.5, '500']) {
    expect((await request(ownerA, 'POST', '/services', { name: 'Shirt', price })).status).toBe(400);
  }
});
