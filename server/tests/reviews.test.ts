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
const { orders, orderStatus, reviews, shops, users } = await import('../src/db/schema.js');

const id = () => `test_${randomUUID()}`;
const customer = id();
const otherCustomer = id();
const owner = id();
const otherOwner = id();

let userIds: string[] = [];
let shopIds: string[] = [];
let server: Server;
let url: string;

function request(clerkId: string | null, method: string, path: string, body?: unknown) {
  return fetch(`${url}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(clerkId && { 'x-test-clerk-id': clerkId }) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

const review = (clerkId: string | null, orderId: string, body: object = { rating: 5 }) =>
  request(clerkId, 'POST', `/orders/${orderId}/review`, body);

async function addOrder(status: (typeof orderStatus.enumValues)[number] = 'completed', shop = 0) {
  const [order] = await db
    .insert(orders)
    .values({ customerId: userIds[0]!, shopId: shopIds[shop]!, handoffType: 'drop_off', total: 100, status })
    .returning();
  return order!.id;
}

beforeAll(async () => {
  const rows = await db
    .insert(users)
    .values([
      { clerkId: customer, role: 'customer' },
      { clerkId: otherCustomer, role: 'customer' },
      { clerkId: owner, role: 'shop_owner' },
      { clerkId: otherOwner, role: 'shop_owner' },
    ])
    .returning();
  userIds = rows.map((row) => row.id);
  const details = { name: 'Shop', phone: '08000000000', address: `Street ${id()}`, lat: -30, lng: -20 };
  const created = await db
    .insert(shops)
    .values([
      { ...details, ownerId: userIds[2]! },
      { ...details, ownerId: userIds[3]! },
    ])
    .returning();
  shopIds = created.map((shop) => shop.id);
  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server?.close();
  if (shopIds.length) {
    await db.delete(reviews).where(inArray(reviews.shopId, shopIds));
    await db.delete(orders).where(inArray(orders.shopId, shopIds));
    await db.delete(shops).where(inArray(shops.id, shopIds));
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  await pool.end();
});

test('only a completed order can be reviewed', async () => {
  for (const status of orderStatus.enumValues) {
    const orderId = await addOrder(status, 1);
    expect([status, (await review(customer, orderId)).status]).toEqual([status, status === 'completed' ? 201 : 409]);
  }
});

test('only the customer who placed the order can review it', async () => {
  const orderId = await addOrder('completed', 1);
  expect((await review(null, orderId)).status).toBe(401);
  expect((await review(otherOwner, orderId)).status).toBe(403);
  expect((await review(otherCustomer, orderId)).status).toBe(404);
  expect(await db.select().from(reviews).where(eq(reviews.orderId, orderId))).toEqual([]);
});

test('an order can be reviewed only once, even with simultaneous requests', async () => {
  const orderId = await addOrder('completed', 1);
  const responses = await Promise.all([1, 2, 3].map((rating) => review(customer, orderId, { rating })));
  expect(responses.map((res) => res.status).sort()).toEqual([201, 409, 409]);
  expect((await review(customer, orderId)).status).toBe(409);
});

test('ratings must be whole numbers from 1 to 5', async () => {
  const orderId = await addOrder('completed', 1);
  for (const rating of [0, 6, 4.5, '5', null]) {
    expect((await review(customer, orderId, { rating })).status).toBe(400);
  }
});

test('the list and the shop page show the average and count for the right shop only', async () => {
  const getShop = async () => (await (await request(null, 'GET', `/shops/${shopIds[0]}`)).json()) as object;
  expect(await getShop()).toMatchObject({ averageRating: null, reviewCount: 0 });

  for (const rating of [5, 4, 4]) await review(customer, await addOrder(), { rating, comment: 'Private words' });
  const shop = await getShop();
  expect(shop).toMatchObject({ averageRating: expect.closeTo(13 / 3), reviewCount: 3 });
  expect(JSON.stringify(shop)).not.toContain('Private words');

  const list = (await (await request(null, 'GET', '/shops?lat=-30&lng=-20&radius=5')).json()) as { id: string }[];
  expect(list.find((found) => found.id === shopIds[0])).toMatchObject({
    averageRating: expect.closeTo(13 / 3),
    reviewCount: 3,
  });
});

test('the customer and the shop see the review on the order', async () => {
  const orderId = await addOrder('completed', 0);
  const read = async (clerkId: string) =>
    ((await (await request(clerkId, 'GET', `/orders/${orderId}`)).json()) as { review: object | null }).review;
  expect(await read(customer)).toBeNull();
  await review(customer, orderId, { rating: 4, comment: 'Neatly folded' });
  expect(await read(customer)).toMatchObject({ rating: 4, comment: 'Neatly folded' });
  expect(await read(owner)).toMatchObject({ rating: 4, comment: 'Neatly folded' });
});
