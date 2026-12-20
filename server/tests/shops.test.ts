// Uses the database in .env. The test shops sit in the mid-Atlantic, away from real ones,
// and are deleted at the end.
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { distanceKm } from '../src/lib/distance.js';
import { startTestServer } from './test-helpers.js';

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: () => ({ userId: null }),
  clerkClient: {},
}));

const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/index.js');
const { services, shops, users } = await import('../src/db/schema.js');

// One degree of latitude is about 111 km. "corner" is inside the 25 km box but outside the circle.
const testShops = [
  { name: 'far', lat: 10.15, lng: -40, isOpen: true },
  { name: 'near', lat: 10.01, lng: -40, isOpen: true },
  { name: 'paused', lat: 10.05, lng: -40, isOpen: false },
  { name: 'corner', lat: 10.2, lng: -39.8, isOpen: true },
  { name: 'outside', lat: 11, lng: -40, isOpen: true },
];
// Marks this run's shops, so searches can tell them apart from real ones. The _ checks escaping.
const tag = `t_${randomUUID()}`;
let userIds: string[] = [];
let shopIds: string[] = [];
let server: Server;
let url: string;

beforeAll(async () => {
  const owners = await db
    .insert(users)
    .values(testShops.map(() => ({ clerkId: `test_${randomUUID()}`, role: 'shop_owner' as const })))
    .returning();
  userIds = owners.map((owner) => owner.id);
  const created = await db
    .insert(shops)
    .values(testShops.map((shop, i) => ({ ...shop, ownerId: userIds[i]!, phone: '08000000000', address: `${tag} Street` })))
    .returning();
  shopIds = created.map((shop) => shop.id);
  await db.insert(services).values([
    { shopId: shopIds[1]!, name: 'Shirt', price: 50_000 },
    { shopId: shopIds[1]!, name: 'Hidden', price: 10_000, isActive: false },
  ]);
  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}/shops`;
});

afterAll(async () => {
  server?.close();
  if (shopIds.length) {
    await db.delete(services).where(inArray(services.shopId, shopIds));
    await db.delete(shops).where(inArray(shops.id, shopIds));
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  await pool.end();
});

const search = (query: string) => fetch(`${url}?${query}`);

test('distanceKm matches a known distance', () => {
  // One degree of latitude.
  expect(distanceKm({ lat: 6, lng: 3 }, { lat: 7, lng: 3 })).toBeCloseTo(111.19, 1);
});

test('shops inside the radius come back nearest first, paused ones included', async () => {
  const res = await search(`lat=10&lng=-40&radius=25&q=${tag}`);
  expect(res.status).toBe(200);
  const found = (await res.json()) as { name: string; isOpen: boolean }[];
  expect(found.map((shop) => shop.name)).toEqual(['near', 'paused', 'far']);
  expect(found[1]!.isOpen).toBe(false);
});

test('a bigger radius finds more shops', async () => {
  const found = (await (await search(`lat=10&lng=-40&radius=100&q=${tag}`)).json()) as unknown[];
  expect(found).toHaveLength(4);
});

test('without a location, shops are listed by name with no distance', async () => {
  const found = (await (await search(`q=${tag}`)).json()) as { name: string; distanceKm: null }[];
  expect(found.map((shop) => shop.name)).toEqual(['corner', 'far', 'near', 'outside', 'paused']);
  expect(found[0]!.distanceKm).toBeNull();
  expect(((await (await search('')).json()) as unknown[]).length).toBeGreaterThanOrEqual(5);
});

test('text search ignores case, works with a location and treats _ literally', async () => {
  const names = async (query: string) =>
    ((await (await search(query)).json()) as { name: string }[]).map((shop) => shop.name);
  expect(await names(`lat=10&lng=-40&q=${tag.toUpperCase()}`)).toEqual(['near', 'paused', 'far']);
  expect(await names(`q=${tag.replace('_', 'x')}`)).toEqual([]);
  expect(await names(`q=${tag.replace('t_', '__')}`)).toEqual([]);
});

test('public responses never include the phone number, owner or hidden services', async () => {
  const [first] = (await (await search('lat=10&lng=-40')).json()) as object[];
  const detail = (await (await fetch(`${url}/${shopIds[1]}`)).json()) as { services: { name: string }[] };
  for (const shop of [first, detail]) {
    expect(shop).toHaveProperty('address');
    expect(shop).not.toHaveProperty('phone');
    expect(shop).not.toHaveProperty('ownerId');
  }
  expect(detail.services.map((service) => service.name)).toEqual(['Shirt']);
});

test('bad input and unknown shops are rejected', async () => {
  for (const query of ['lat=10', 'lng=10', 'lat=&lng=', 'lat=91&lng=0', 'lat=a&lng=0', 'lat=1&lng=1&radius=5000']) {
    expect((await search(query)).status).toBe(400);
  }
  expect((await fetch(`${url}/not-a-uuid`)).status).toBe(400);
  expect((await fetch(`${url}/${randomUUID()}`)).status).toBe(404);
});

test('a null character in the search is refused, not a server error', async () => {
  expect((await search('q=a%00b')).status).toBe(400);
});
