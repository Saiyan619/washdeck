// Uses the database in .env. Clerk and Cloudinary are faked; the rows created here are deleted at the end.
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq, inArray } from 'drizzle-orm';
import type { Request } from 'express';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { startTestServer } from './test-helpers.js';

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: (req: Request) => ({ userId: req.get('x-test-clerk-id') ?? null }),
  clerkClient: {},
}));

// Every upload "exists" as a small image unless a test says otherwise.
vi.mock('../src/lib/cloudinary.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/cloudinary.js')>()),
  findUpload: vi.fn(),
  deleteUpload: vi.fn(),
}));

const { app } = await import('../src/app.js');
const { db, pool } = await import('../src/db/index.js');
const { shopPhotos, shops, users } = await import('../src/db/schema.js');
const cloudinary = await import('../src/lib/cloudinary.js');
const findUpload = vi.mocked(cloudinary.findUpload);
const deleteUpload = vi.mocked(cloudinary.deleteUpload);

const run = randomUUID().slice(0, 8);
const ownerA = `test_${randomUUID()}`;
const ownerB = `test_${randomUUID()}`;
const ownerC = `test_${randomUUID()}`;
const customer = `test_${randomUUID()}`;
const shopIds: Record<string, string> = {};
let userIds: string[] = [];
let server: Server;
let url: string;

function request(clerkId: string | null, method: string, path: string, body?: unknown) {
  return fetch(`${url}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(clerkId && { 'x-test-clerk-id': clerkId }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

const newPublicId = (owner: string) => `washdeck/shops/${shopIds[owner]}/${randomUUID()}`;

function savePhoto(owner: string, kind: string, publicId = newPublicId(owner)) {
  return request(owner, 'POST', '/my-shop/photos', { kind, publicId });
}

async function photosOf(owner: string) {
  return db.select().from(shopPhotos).where(eq(shopPhotos.shopId, shopIds[owner]!));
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

  for (const owner of [ownerA, ownerB, ownerC]) {
    const res = await request(owner, 'POST', '/my-shop', {
      name: `Photo test ${run} ${owner.slice(-4)}`,
      phone: '+234 800 000 0000',
      address: '1 Test Street, Lagos',
      lat: 6.5244,
      lng: 3.3792,
    });
    expect(res.status).toBe(201);
    shopIds[owner] = ((await res.json()) as { id: string }).id;
  }
});

beforeEach(() => {
  findUpload.mockReset().mockResolvedValue({ width: 1200, height: 900, bytes: 300_000, isImage: true });
  deleteUpload.mockReset().mockResolvedValue();
});

afterAll(async () => {
  server?.close();
  const ids = Object.values(shopIds);
  if (ids.length) {
    await db.delete(shopPhotos).where(inArray(shopPhotos.shopId, ids));
    await db.delete(shops).where(inArray(shops.id, ids));
  }
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  await pool.end();
});

test('signed-out users and customers cannot add or remove photos', async () => {
  const routes: [string, string][] = [
    ['POST', '/my-shop/photos/sign'],
    ['POST', '/my-shop/photos'],
    ['DELETE', `/my-shop/photos/${randomUUID()}`],
  ];
  for (const [method, path] of routes) {
    expect((await request(null, method, path, { kind: 'front' })).status).toBe(401);
    expect((await request(customer, method, path, { kind: 'front' })).status).toBe(403);
  }
});

test('a signed upload goes into the shop’s own folder', async () => {
  const res = await request(ownerA, 'POST', '/my-shop/photos/sign', { kind: 'front' });
  expect(res.status).toBe(200);
  const { fields } = (await res.json()) as { fields: { public_id: string; signature: string } };
  expect(fields.public_id).toMatch(new RegExp(`^washdeck/shops/${shopIds[ownerA]}/[0-9a-f-]{36}$`));
  expect(fields.signature).toBeTruthy();
});

test('a photo from another shop’s folder, or a made-up name, is refused', async () => {
  expect((await savePhoto(ownerA, 'work', newPublicId(ownerB))).status).toBe(400);
  expect((await savePhoto(ownerA, 'work', `washdeck/shops/${shopIds[ownerA]}/../x`)).status).toBe(400);
  expect(await photosOf(ownerA)).toHaveLength(0);
});

test('a missing, oversized or non-image upload is refused, and a bad one is deleted', async () => {
  findUpload.mockResolvedValueOnce(null);
  expect((await savePhoto(ownerA, 'work')).status).toBe(400);

  const big = newPublicId(ownerA);
  findUpload.mockResolvedValueOnce({ width: 4000, height: 3000, bytes: 6_000_000, isImage: true });
  expect((await savePhoto(ownerA, 'work', big)).status).toBe(400);
  expect(deleteUpload).toHaveBeenCalledWith(big);

  findUpload.mockResolvedValueOnce({ width: 0, height: 0, bytes: 1000, isImage: false });
  expect((await savePhoto(ownerA, 'work')).status).toBe(400);
  expect(await photosOf(ownerA)).toHaveLength(0);
});

test('a new front photo replaces the old one and deletes it from Cloudinary', async () => {
  const first = newPublicId(ownerA);
  const second = newPublicId(ownerA);
  expect((await savePhoto(ownerA, 'front', first)).status).toBe(201);
  expect((await savePhoto(ownerA, 'front', second)).status).toBe(201);

  const fronts = (await photosOf(ownerA)).filter((photo) => photo.kind === 'front');
  expect(fronts.map((photo) => photo.publicId)).toEqual([second]);
  expect(deleteUpload).toHaveBeenCalledWith(first);
  expect(deleteUpload).not.toHaveBeenCalledWith(second);
});

test('saving the same photo twice is refused without deleting it', async () => {
  const publicId = newPublicId(ownerA);
  expect((await savePhoto(ownerA, 'owner', publicId)).status).toBe(201);
  expect((await savePhoto(ownerA, 'owner', publicId)).status).toBe(409);
  expect(deleteUpload).not.toHaveBeenCalledWith(publicId);
});

test('a shop gets at most 3 work photos and 5 in all', async () => {
  // Shop A already has a front and an owner photo from the tests above.
  for (let i = 0; i < 3; i++) expect((await savePhoto(ownerA, 'work')).status).toBe(201);

  const fourth = newPublicId(ownerA);
  expect((await savePhoto(ownerA, 'work', fourth)).status).toBe(409);
  expect(deleteUpload).toHaveBeenCalledWith(fourth);
  expect((await request(ownerA, 'POST', '/my-shop/photos/sign', { kind: 'work' })).status).toBe(409);

  // A full shop can still replace its front photo.
  expect((await request(ownerA, 'POST', '/my-shop/photos/sign', { kind: 'front' })).status).toBe(200);
  expect((await savePhoto(ownerA, 'front')).status).toBe(201);
  expect(await photosOf(ownerA)).toHaveLength(5);
});

test('simultaneous saves never go over the limit', async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => savePhoto(ownerC, 'work')));
  const statuses = results.map((res) => res.status).sort();
  expect(statuses).toEqual([201, 201, 201, 409, 409, 409, 409, 409]);
  expect(await photosOf(ownerC)).toHaveLength(3);
});

test('an owner can remove their own photos but not another shop’s', async () => {
  const res = await savePhoto(ownerB, 'work');
  const { id, publicId } = (await res.json()) as { id: string; publicId: string };

  expect((await request(ownerA, 'DELETE', `/my-shop/photos/${id}`)).status).toBe(404);
  expect(await photosOf(ownerB)).toHaveLength(1);

  expect((await request(ownerB, 'DELETE', `/my-shop/photos/${id}`)).status).toBe(204);
  expect(await photosOf(ownerB)).toHaveLength(0);
  expect(deleteUpload).toHaveBeenCalledWith(publicId);
});

test('photos appear on My shop and in the public shop responses', async () => {
  const front = (await photosOf(ownerA)).find((photo) => photo.kind === 'front')!;

  const mine = (await (await request(ownerA, 'GET', '/my-shop')).json()) as { photos: unknown[] };
  expect(mine.photos).toHaveLength(5);

  const detail = (await (await request(null, 'GET', `/shops/${shopIds[ownerA]}`)).json()) as {
    frontPhotoId: string;
    photos: { kind: string; publicId: string; width: number; height: number }[];
  };
  expect(detail.frontPhotoId).toBe(front.publicId);
  expect(detail.photos).toHaveLength(5);
  expect(detail.photos).toContainEqual(expect.objectContaining({ kind: 'front', publicId: front.publicId, width: 1200 }));

  const list = (await (await request(null, 'GET', `/shops?q=${encodeURIComponent(`Photo test ${run}`)}`)).json()) as {
    id: string;
    frontPhotoId: string | null;
  }[];
  expect(list.find((shop) => shop.id === shopIds[ownerA])?.frontPhotoId).toBe(front.publicId);
  expect(list.find((shop) => shop.id === shopIds[ownerB])?.frontPhotoId).toBeNull();
});
