// Clerk is faked. Nothing here reaches the database: unknown routes are enough to count requests.
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Request } from 'express';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { startTestServer } from './test-helpers.js';

vi.stubEnv('WRITES_PER_MINUTE', '3');

vi.mock('@clerk/express', () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  getAuth: (req: Request) => ({ userId: req.get('x-test-clerk-id') ?? null }),
  clerkClient: {},
}));

const { app } = await import('../src/app.js');
const { pool } = await import('../src/db/index.js');

let server: Server;
let url: string;

beforeAll(async () => {
  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}/nothing-here`;
});

afterAll(async () => {
  server?.close();
  await pool.end();
});

const send = (user: string, method: string) => fetch(url, { method, headers: { 'x-test-clerk-id': user } });

test('writes are limited per user, and reads are not', async () => {
  for (let i = 0; i < 3; i++) expect((await send('ada', 'POST')).status).toBe(404);

  const refused = await send('ada', 'PATCH');
  expect(refused.status).toBe(429);
  expect(await refused.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });

  expect((await send('ada', 'GET')).status).toBe(404);
  expect((await send('bola', 'POST')).status).toBe(404);
});
