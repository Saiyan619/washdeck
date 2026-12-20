// Uses the database in .env. Clerk is faked; the rows created here are deleted at the end.
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inArray } from 'drizzle-orm';
import type { Request } from 'express';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { startTestServer } from './test-helpers.js';

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: (req: Request) => ({ userId: req.get('x-test-clerk-id') ?? null }),
  verifyToken: async (token: string) => {
    if (!token.startsWith('test_')) throw new Error('Invalid token');
    return { sub: token };
  },
  clerkClient: {},
}));

const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/index.js');
const { orderItems, orders, services, shops, users } = await import('../src/db/schema.js');
const { startRealtime } = await import('../src/lib/realtime.js');

const id = () => `test_${randomUUID()}`;
const customer = id();
const otherCustomer = id();
const owner = id();
const otherOwner = id();
const newOwner = id();
const noRole = id();

type Event = { name: string; id: string; status: string };

let userIds: string[] = [];
let shopId: string;
let serviceId: string;
let server: Server;
let realtime: ReturnType<typeof startRealtime>;
let url: string;
const sockets: Socket[] = [];

// Connects and collects every event the socket receives.
async function listen(token: string) {
  const socket = connect(url, { auth: { token }, reconnection: false, forceNew: true });
  sockets.push(socket);
  const events: Event[] = [];
  socket.onAny((name: string, order: Omit<Event, 'name'>) => events.push({ name, ...order }));
  await new Promise<void>((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', reject);
  });
  return events;
}

async function call(clerkId: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-test-clerk-id': clerkId },
    body: body ? JSON.stringify(body) : undefined,
  });
  expect(res.ok).toBe(true);
  return (await res.json()) as { id: string };
}

const placeOrder = () =>
  call(customer, 'POST', '/orders', {
    shopId,
    handoffType: 'drop_off',
    items: [{ serviceId, quantity: 1 }],
  });

// Long enough for an event sent to the wrong socket to show up.
const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

beforeAll(async () => {
  const contact = { name: 'Ada', phone: '08001234567' };
  const rows = await db
    .insert(users)
    .values([
      { clerkId: customer, role: 'customer', ...contact },
      { clerkId: otherCustomer, role: 'customer', ...contact },
      { clerkId: owner, role: 'shop_owner' },
      { clerkId: otherOwner, role: 'shop_owner' },
      { clerkId: newOwner, role: 'shop_owner' },
      { clerkId: noRole },
    ])
    .returning();
  userIds = rows.map((row) => row.id);
  const details = { name: 'Shop', phone: '08000000000', address: 'Test Street', lat: -20, lng: -20 };
  const created = await db
    .insert(shops)
    .values([
      { ...details, ownerId: userIds[2]! },
      { ...details, ownerId: userIds[3]! },
    ])
    .returning();
  shopId = created[0]!.id;
  const [service] = await db.insert(services).values({ shopId, name: 'Shirt', price: 50_000 }).returning();
  serviceId = service!.id;

  server = await startTestServer(app);
  realtime = startRealtime(server);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});

afterAll(async () => {
  await realtime?.close();
  if (userIds.length) {
    const testOrders = db.select({ id: orders.id }).from(orders).where(inArray(orders.customerId, userIds));
    const testShops = db.select({ id: shops.id }).from(shops).where(inArray(shops.ownerId, userIds));
    await db.delete(orderItems).where(inArray(orderItems.orderId, testOrders));
    await db.delete(orders).where(inArray(orders.customerId, userIds));
    await db.delete(services).where(inArray(services.shopId, testShops));
    await db.delete(shops).where(inArray(shops.ownerId, userIds));
    await db.delete(users).where(inArray(users.id, userIds));
  }
  await pool.end();
});

test('connections without a valid token or a role are refused', async () => {
  for (const token of ['', 'forged', noRole]) {
    await expect(listen(token)).rejects.toThrow('UNAUTHORIZED');
  }
});

test('a new order reaches only its shop, with nothing but the id and status', async () => {
  const [shop, otherShop, stranger] = await Promise.all([listen(owner), listen(otherOwner), listen(otherCustomer)]);
  const { id: orderId } = await placeOrder();
  await vi.waitFor(() => expect(shop).toEqual([{ name: 'order:new', id: orderId, status: 'requested' }]));
  await settle();
  expect(otherShop).toEqual([]);
  expect(stranger).toEqual([]);
});

test('status changes reach the customer and the shop, and nobody else', async () => {
  const { id: orderId } = await placeOrder();
  const [buyer, shop, otherShop, stranger] = await Promise.all([
    listen(customer),
    listen(owner),
    listen(otherOwner),
    listen(otherCustomer),
  ]);
  await call(owner, 'PATCH', `/orders/${orderId}/status`, { status: 'accepted' });
  await call(customer, 'POST', `/orders/${orderId}/cancel`);

  const expected = ['accepted', 'cancelled'].map((status) => ({ name: 'order:status', id: orderId, status }));
  await vi.waitFor(() => expect(buyer).toEqual(expected));
  await vi.waitFor(() => expect(shop).toEqual(expected));
  await settle();
  expect(otherShop).toEqual([]);
  expect(stranger).toEqual([]);
});

test('a refused status change sends nothing', async () => {
  const { id: orderId } = await placeOrder();
  const buyer = await listen(customer);
  const res = await fetch(`${url}/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-test-clerk-id': owner },
    body: JSON.stringify({ status: 'completed' }),
  });
  expect(res.status).toBe(409);
  await settle();
  expect(buyer).toEqual([]);
});

test('an owner who is already connected gets orders for a shop they create', async () => {
  const events = await listen(newOwner);
  const shop = await call(newOwner, 'POST', '/my-shop', {
    name: 'New shop',
    phone: '08000000000',
    address: 'Test Street',
    lat: -20,
    lng: -20,
  });
  const service = await call(newOwner, 'POST', '/my-shop/services', { name: 'Duvet', price: 1000 });
  const order = await call(customer, 'POST', '/orders', {
    shopId: shop.id,
    handoffType: 'drop_off',
    items: [{ serviceId: service.id, quantity: 1 }],
  });
  await vi.waitFor(() => expect(events).toEqual([{ name: 'order:new', id: order.id, status: 'requested' }]));
});
