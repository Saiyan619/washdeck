import { clerkMiddleware } from '@clerk/express';
import cors from 'cors';
import { sql } from 'drizzle-orm';
import express from 'express';
import { db } from './db/index.js';
import { env } from './env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { limitRequests } from './middleware/rate-limit.js';
import { meRouter } from './routes/me.js';
import { myShopRouter } from './routes/my-shop.js';
import { myOrdersRouter, ordersRouter } from './routes/orders.js';
import { shopsRouter } from './routes/shops.js';

export const app = express();

app.disable('x-powered-by');

app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json());

// Fails with a 500 if the database can't be reached.
app.get('/health', async (_req, res) => {
  await db.execute(sql`select 1`);
  res.json({ status: 'ok' });
});

// Reads and verifies the session token. requireUser then rejects signed-out requests.
app.use(
  clerkMiddleware({
    publishableKey: env.CLERK_PUBLISHABLE_KEY,
    secretKey: env.CLERK_SECRET_KEY,
    authorizedParties: [env.CLIENT_ORIGIN],
  }),
);

app.use(
  limitRequests({
    limit: env.WRITES_PER_MINUTE,
    windowMs: 60_000,
    message: 'Too many changes at once. Wait a minute and try again.',
  }),
);

app.use('/me', meRouter);
app.use('/my-shop', myShopRouter);
app.use('/shops', shopsRouter);
app.use('/my-orders', myOrdersRouter);
app.use('/orders', ordersRouter);

app.use(notFoundHandler);
app.use(errorHandler);
