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
const { orderItems, orders, orderStatus, services, shops, users } = await import('../src/db/schema.js');
const { transitions } = await import('../src/lib/order-status.js');

const id = () => `test_${randomUUID()}`;
const customer = id();
const otherCustomer = id();
const owner = id();
const otherOwner = id();
const noRole = id();

let userIds: string[] = [];
let shopIds: string[] = [];
let shirt: string;
let duvet: string;
let hidden: string;
let otherShopService: string;
let server: Server;
let url: string;

function request(clerkId: string | null, method: string, path: string, body?: unknown) {
  return fetch(`${url}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(clerkId && { 'x-test-clerk-id': clerkId }) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

const orderBody = (changes: object = {}) => ({
  shopId: shopIds[0],
  handoffType: 'drop_off',
  items: [
    { serviceId: shirt, quantity: 3 },
    { serviceId: duvet, quantity: 1 },
  ],
  ...changes,
});

async function placeOrder() {
  const res = await request(customer, 'POST', '/orders', orderBody());
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string; total: number; status: string };
}

const getOrder = async (clerkId: string, orderId: string) =>
  (await (await request(clerkId, 'GET', `/orders/${orderId}`)).json()) as Record<string, unknown>;

const answer = (clerkId: string | null, orderId: string, status: string) =>
  request(clerkId, 'PATCH', `/orders/${orderId}/status`, { status });

beforeAll(async () => {
  const rows = await db
    .insert(users)
    .values([
      { clerkId: customer, role: 'customer', name: 'Ada', phone: '0800 222 3333' },
      { clerkId: otherCustomer, role: 'customer' },
      { clerkId: owner, role: 'shop_owner' },
      { clerkId: otherOwner, role: 'shop_owner' },
      { clerkId: noRole },
    ])
    .returning();
  userIds = rows.map((row) => row.id);
  const details = { phone: '0800 000 0000', address: 'Test Street', lat: 10, lng: -40 };
  const createdShops = await db
    .insert(shops)
    .values([
      { ...details, ownerId: userIds[2]!, name: 'Shop' },
      { ...details, ownerId: userIds[3]!, name: 'Other shop' },
    ])
    .returning();
  shopIds = createdShops.map((shop) => shop.id);
  const created = await db
    .insert(services)
    .values([
      { shopId: shopIds[0]!, name: 'Shirt', price: 50_000 },
      { shopId: shopIds[0]!, name: 'Duvet', price: 300_000 },
      { shopId: shopIds[0]!, name: 'Hidden', price: 100, isActive: false },
      { shopId: shopIds[1]!, name: 'Elsewhere', price: 1_000_000_000 },
    ])
    .returning();
  [shirt, duvet, hidden, otherShopService] = created.map((service) => service.id) as [string, string, string, string];

  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server?.close();
  if (shopIds.length) {
    const testOrders = db.select({ id: orders.id }).from(orders).where(inArray(orders.shopId, shopIds));
    await db.delete(orderItems).where(inArray(orderItems.orderId, testOrders));
    await db.delete(orders).where(inArray(orders.shopId, shopIds));
    await db.delete(services).where(inArray(services.shopId, shopIds));
    await db.delete(shops).where(inArray(shops.id, shopIds));
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  await pool.end();
});

test('each order route only accepts the right role', async () => {
  const path = `/orders/${randomUUID()}`;
  const checks: [string, string, string[]][] = [
    ['POST', '/orders', [owner, noRole]],
    ['GET', '/my-orders', [owner, noRole]],
    ['GET', '/my-shop/orders', [customer, noRole]],
    ['PATCH', `${path}/status`, [customer, noRole]],
    ['POST', `${path}/cancel`, [owner, noRole]],
    ['GET', path, [noRole]],
  ];
  for (const [method, route, refused] of checks) {
    expect((await request(null, method, route)).status).toBe(401);
    for (const clerkId of refused) expect((await request(clerkId, method, route)).status).toBe(403);
  }
});

test('the server works out the total and ignores anything the client sends', async () => {
  const res = await request(
    customer,
    'POST',
    '/orders',
    orderBody({ total: 1, status: 'completed', items: [{ serviceId: shirt, quantity: 3, unitPrice: 1, price: 1 }] }),
  );
  expect(res.status).toBe(201);
  expect(await res.json()).toMatchObject({ total: 150_000, status: 'requested' });
});

test('changing a service later does not change an existing order', async () => {
  const { id: orderId, total } = await placeOrder();
  expect(total).toBe(450_000);
  await db.update(services).set({ name: 'Renamed', price: 1 }).where(eq(services.id, shirt));
  const order = await getOrder(customer, orderId);
  await db.update(services).set({ name: 'Shirt', price: 50_000 }).where(eq(services.id, shirt));
  expect(order).toMatchObject({
    total: 450_000,
    items: [
      { name: 'Duvet', unitPrice: 300_000, quantity: 1 },
      { name: 'Shirt', unitPrice: 50_000, quantity: 3 },
    ],
  });
});

test('only the customer and the shop can see an order', async () => {
  const { id: orderId } = await placeOrder();
  expect((await request(customer, 'GET', `/orders/${orderId}`)).status).toBe(200);
  expect((await request(owner, 'GET', `/orders/${orderId}`)).status).toBe(200);
  expect((await request(otherCustomer, 'GET', `/orders/${orderId}`)).status).toBe(404);
  expect((await request(otherOwner, 'GET', `/orders/${orderId}`)).status).toBe(404);

  const ids = async (clerkId: string, path: string) =>
    ((await (await request(clerkId, 'GET', path)).json()) as { id: string }[]).map((order) => order.id);
  expect(await ids(customer, '/my-orders')).toContain(orderId);
  expect(await ids(owner, '/my-shop/orders')).toContain(orderId);
  expect(await ids(otherCustomer, '/my-orders')).toEqual([]);
  expect(await ids(otherOwner, '/my-shop/orders')).toEqual([]);
});

test('phone numbers are shared only after the shop accepts', async () => {
  const accepted = await placeOrder();
  const rejected = await placeOrder();
  expect(await getOrder(customer, accepted.id)).toMatchObject({ status: 'requested', shop: { phone: null } });
  expect(await getOrder(owner, accepted.id)).toMatchObject({ customer: { name: 'Ada', phone: null } });

  expect((await answer(owner, accepted.id, 'accepted')).status).toBe(200);
  expect((await answer(owner, rejected.id, 'rejected')).status).toBe(200);
  expect(await getOrder(customer, accepted.id)).toMatchObject({
    status: 'accepted',
    shop: { phone: '0800 000 0000' },
  });
  expect(await getOrder(owner, accepted.id)).toMatchObject({ customer: { name: 'Ada', phone: '0800 222 3333' } });
  expect(await getOrder(customer, rejected.id)).toMatchObject({ status: 'rejected', shop: { phone: null } });
  expect(await getOrder(owner, rejected.id)).toMatchObject({ customer: { phone: null } });
});

test('another shop or customer cannot change the order, and only one answer wins', async () => {
  const { id: orderId } = await placeOrder();
  expect((await answer(otherOwner, orderId, 'accepted')).status).toBe(404);
  expect((await request(otherCustomer, 'POST', `/orders/${orderId}/cancel`)).status).toBe(404);

  const responses = await Promise.all([answer(owner, orderId, 'accepted'), answer(owner, orderId, 'rejected')]);
  expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
});

test('bad orders are rejected', async () => {
  const status = async (changes: object) => (await request(customer, 'POST', '/orders', orderBody(changes))).status;
  expect(await status({ items: [] })).toBe(400);
  expect(await status({ items: [{ serviceId: shirt, quantity: 0 }] })).toBe(400);
  expect(await status({ items: [{ serviceId: shirt, quantity: 1.5 }] })).toBe(400);
  expect(await status({ items: [1, 1].map((quantity) => ({ serviceId: shirt, quantity })) })).toBe(400);
  expect(await status({ handoffType: 'drone' })).toBe(400);
  expect(await status({ shopId: randomUUID() })).toBe(404);
  expect(await status({ items: [{ serviceId: hidden, quantity: 1 }] })).toBe(409);
  expect(await status({ items: [{ serviceId: otherShopService, quantity: 1 }] })).toBe(409);
  expect(await status({ shopId: shopIds[1], items: [{ serviceId: otherShopService, quantity: 3 }] })).toBe(400);
});

test('a paused shop gets no new orders', async () => {
  await db.update(shops).set({ isOpen: false }).where(eq(shops.id, shopIds[0]!));
  const res = await request(customer, 'POST', '/orders', orderBody());
  await db.update(shops).set({ isOpen: true }).where(eq(shops.id, shopIds[0]!));
  expect(res.status).toBe(409);
});

test('a customer must give a name and phone number before ordering', async () => {
  expect((await request(otherCustomer, 'POST', '/orders', orderBody())).status).toBe(409);
  expect((await request(otherCustomer, 'PATCH', '/me', { name: 'Bola', phone: 'abc' })).status).toBe(400);
  expect((await request(otherCustomer, 'PATCH', '/me', { name: ' ', phone: '08001234567' })).status).toBe(400);
  expect((await request(owner, 'PATCH', '/me', { name: 'Bola', phone: '08001234567' })).status).toBe(403);

  // The role can't be changed this way.
  const details = { name: 'Bola', phone: '08001234567', role: 'shop_owner' };
  const res = await request(otherCustomer, 'PATCH', '/me', details);
  expect(await res.json()).toMatchObject({ name: 'Bola', phone: '08001234567', role: 'customer' });
  expect((await request(otherCustomer, 'POST', '/orders', orderBody())).status).toBe(201);
});

const setStatus = (orderId: string, status: (typeof orderStatus.enumValues)[number]) =>
  db.update(orders).set({ status }).where(eq(orders.id, orderId));

// Written out by hand, so a mistake in the code's table fails here.
const ALLOWED = {
  shop_owner: ['requested>accepted', 'requested>rejected', 'accepted>in_progress', 'in_progress>ready', 'ready>completed'],
  customer: ['requested>cancelled', 'accepted>cancelled'],
};

test('every status change follows the table, and no other change is possible', async () => {
  expect(transitions).toHaveLength(7);
  const { id: orderId } = await placeOrder();

  for (const from of orderStatus.enumValues) {
    for (const to of orderStatus.enumValues) {
      await setStatus(orderId, from);
      const allowed = ALLOWED.shop_owner.includes(`${from}>${to}`);
      const res = await answer(owner, orderId, to);
      expect([from, to, res.status]).toEqual([from, to, allowed ? 200 : 409]);
      expect(await getOrder(owner, orderId)).toMatchObject({ status: allowed ? to : from });
    }

    await setStatus(orderId, from);
    const allowed = ALLOWED.customer.includes(`${from}>cancelled`);
    const res = await request(customer, 'POST', `/orders/${orderId}/cancel`);
    expect([from, 'cancel', res.status]).toEqual([from, 'cancel', allowed ? 200 : 409]);
    expect(await getOrder(customer, orderId)).toMatchObject({ status: allowed ? 'cancelled' : from });
  }
});

test('when the customer cancels as the shop starts work, only one succeeds', async () => {
  const { id: orderId } = await placeOrder();
  for (let round = 0; round < 10; round++) {
    await setStatus(orderId, 'accepted');
    const [started, cancelled] = await Promise.all([
      answer(owner, orderId, 'in_progress'),
      request(customer, 'POST', `/orders/${orderId}/cancel`),
    ]);
    expect([started.status, cancelled.status].sort()).toEqual([200, 409]);
    expect(await getOrder(customer, orderId)).toMatchObject({
      status: started.status === 200 ? 'in_progress' : 'cancelled',
    });
  }
});

test('a refused change explains why', async () => {
  const { id: orderId } = await placeOrder();
  await setStatus(orderId, 'in_progress');
  const res = await request(customer, 'POST', `/orders/${orderId}/cancel`);
  expect(await res.json()).toEqual({
    error: { code: 'CONFLICT', message: "This order is in progress, so it can't be changed to cancelled" },
  });
});
