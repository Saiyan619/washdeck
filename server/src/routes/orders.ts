import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { handoffType, orderItems, orders, orderStatus, reviews, services, shops, users, type OrderStatus } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { changeOrderStatus } from '../lib/order-status.js';
import { getOwnedOrder } from '../lib/ownership.js';
import { notifyNewOrder } from '../lib/realtime.js';
import { env } from '../env.js';
import { text } from '../lib/validation.js';
import { currentUser, requireRole, requireUser } from '../middleware/auth.js';
import { limitRequests } from '../middleware/rate-limit.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

const orderBody = z.object({
  shopId: z.uuid(),
  handoffType: z.enum(handoffType.enumValues),
  note: text(500).min(1).nullable().optional(),
  items: z
    .array(z.object({ serviceId: z.uuid(), quantity: z.number().int().min(1).max(100) }))
    .min(1, 'Choose at least one service')
    .max(50)
    .refine(
      (items) => new Set(items.map((item) => item.serviceId)).size === items.length,
      'List each service once',
    ),
});

const statusBody = z.object({ status: z.enum(orderStatus.enumValues) });

const reviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  comment: text(1000).min(1).nullable().optional(),
});

const orderParams = z.object({ id: z.uuid() });

// The customer and the shop see each other's phone number only once the shop has taken on the order.
const PHONE_VISIBLE: OrderStatus[] = ['accepted', 'in_progress', 'ready', 'completed'];

export const myOrdersRouter = Router();

myOrdersRouter.get('/', requireUser, requireRole('customer'), async (req, res) => {
  const myOrders = await db
    .select({
      id: orders.id,
      status: orders.status,
      handoffType: orders.handoffType,
      total: orders.total,
      createdAt: orders.createdAt,
      shopName: shops.name,
    })
    .from(orders)
    .innerJoin(shops, eq(shops.id, orders.shopId))
    .where(eq(orders.customerId, currentUser(req).id))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  res.json(myOrders);
});

export const ordersRouter = Router();

ordersRouter.use(requireUser);

// Stricter than the general limit, because every order alerts a shop.
const limitNewOrders = limitRequests({
  limit: env.ORDERS_PER_10_MINUTES,
  windowMs: 10 * 60_000,
  message: 'You have sent a lot of orders. Wait a few minutes and try again.',
});

ordersRouter.post('/', requireRole('customer'), limitNewOrders, async (req, res) => {
  const body = orderBody.parse(req.body);
  const customer = currentUser(req);
  if (!customer.name || !customer.phone) {
    throw new AppError(409, 'CONFLICT', 'Add your name and phone number first, so the shop can reach you');
  }

  const [shop] = await db.select().from(shops).where(eq(shops.id, body.shopId));
  if (!shop) throw new AppError(404, 'NOT_FOUND', 'Shop not found');
  if (!shop.isOpen) throw new AppError(409, 'CONFLICT', 'This shop is not taking orders right now');

  const offered = await db
    .select()
    .from(services)
    .where(
      and(
        eq(services.shopId, shop.id),
        eq(services.isActive, true),
        inArray(
          services.id,
          body.items.map((item) => item.serviceId),
        ),
      ),
    );

  // Names and prices come from the database, never from the request.
  const items = body.items.map(({ serviceId, quantity }) => {
    const service = offered.find((candidate) => candidate.id === serviceId);
    if (!service) {
      throw new AppError(409, 'CONFLICT', 'This shop no longer offers one of these services. Refresh and try again.');
    }
    return { serviceId, quantity, nameSnapshot: service.name, unitPriceSnapshot: service.price };
  });

  const total = items.reduce((sum, item) => sum + item.unitPriceSnapshot * item.quantity, 0);
  if (total > MAX_POSTGRES_INTEGER) throw new AppError(400, 'BAD_REQUEST', 'This order is too large');

  const order = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(orders)
      .values({
        customerId: customer.id,
        shopId: shop.id,
        handoffType: body.handoffType,
        note: body.note,
        total,
      })
      .returning();
    await tx.insert(orderItems).values(items.map((item) => ({ ...item, orderId: created!.id })));
    return created!;
  });

  notifyNewOrder(order);
  res.status(201).json({ id: order.id, status: order.status, total: order.total });
});

// For the customer who placed the order and the shop that received it.
ordersRouter.get('/:id', requireRole('customer', 'shop_owner'), async (req, res) => {
  const { id } = orderParams.parse(req.params);
  const user = currentUser(req);
  const { customerId, shopId, ...order } = await getOwnedOrder(user, id);

  const items = await db
    .select({
      id: orderItems.id,
      name: orderItems.nameSnapshot,
      unitPrice: orderItems.unitPriceSnapshot,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, id))
    .orderBy(asc(orderItems.nameSnapshot), asc(orderItems.id));

  const [shop] = await db
    .select({
      id: shops.id,
      name: shops.name,
      address: shops.address,
      lat: shops.lat,
      lng: shops.lng,
      phone: shops.phone,
    })
    .from(shops)
    .where(eq(shops.id, shopId));

  const [customer] = await db
    .select({ name: users.name, phone: users.phone })
    .from(users)
    .where(eq(users.id, customerId));

  const [review] = await db
    .select({ rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt })
    .from(reviews)
    .where(eq(reviews.orderId, id));

  const showPhones = PHONE_VISIBLE.includes(order.status);
  res.json({
    ...order,
    items,
    shop: { ...shop!, phone: showPhones ? shop!.phone : null },
    customer: { ...customer!, phone: showPhones ? customer!.phone : null },
    review: review ?? null,
  });
});

ordersRouter.patch('/:id/status', requireRole('shop_owner'), async (req, res) => {
  const { id } = orderParams.parse(req.params);
  const { status } = statusBody.parse(req.body);
  res.json(await changeOrderStatus(currentUser(req), id, status));
});

ordersRouter.post('/:id/cancel', requireRole('customer'), async (req, res) => {
  const { id } = orderParams.parse(req.params);
  res.json(await changeOrderStatus(currentUser(req), id, 'cancelled'));
});

ordersRouter.post('/:id/review', requireRole('customer'), async (req, res) => {
  const { id } = orderParams.parse(req.params);
  const { rating, comment } = reviewBody.parse(req.body);
  const order = await getOwnedOrder(currentUser(req), id);
  if (order.status !== 'completed') {
    throw new AppError(409, 'CONFLICT', 'You can review an order once it is completed');
  }

  const [review] = await db
    .insert(reviews)
    .values({ orderId: id, customerId: order.customerId, shopId: order.shopId, rating, comment })
    .onConflictDoNothing({ target: reviews.orderId })
    .returning({ rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt });
  if (!review) throw new AppError(409, 'CONFLICT', 'You have already reviewed this order');
  res.status(201).json(review);
});
