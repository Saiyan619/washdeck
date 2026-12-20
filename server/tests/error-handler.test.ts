import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/lib/errors.js';
import { errorHandler, notFoundHandler } from '../src/middleware/error-handler.js';
import { startTestServer } from './test-helpers.js';

let server: Server;
let url: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.post('/validate', (req, res) => {
    res.json(z.object({ name: z.string() }).parse(req.body));
  });
  app.get('/conflict', () => {
    throw new AppError(409, 'CONFLICT', 'Already done');
  });
  app.get('/crash', async () => {
    throw new Error('secret detail');
  });
  app.get('/item/:id', (_req, res) => {
    res.json({});
  });
  app.use(notFoundHandler);
  app.use(errorHandler);

  server = await startTestServer(app);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

const post = (body: string) =>
  fetch(`${url}/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

test('a Zod failure returns 400 with the failing field', async () => {
  const res = await post('{"name": 5}');
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({
    error: { code: 'VALIDATION_ERROR', details: [{ path: 'name' }] },
  });
});

test('malformed JSON returns 400', async () => {
  const res = await post('{oops');
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
});

test('an AppError keeps its status, code and message', async () => {
  const res = await fetch(`${url}/conflict`);
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: { code: 'CONFLICT', message: 'Already done' } });
});

test('an unknown route returns 404', async () => {
  const res = await fetch(`${url}/nope`);
  expect(res.status).toBe(404);
  expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
});

test('an unexpected error returns 500 without leaking its message', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const res = await fetch(`${url}/crash`);
  expect(res.status).toBe(500);
  expect(await res.text()).not.toContain('secret detail');
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

test('a malformed URL returns 400', async () => {
  const res = await fetch(`${url}/item/%E0%A4%A`);
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
});
