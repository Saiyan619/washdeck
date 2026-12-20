import { asc, desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { orders, services, shops, users } from '../db/schema.js';
import { AppError } from '../lib/errors.js';
import { getOwnedService, getOwnedShop } from '../lib/ownership.js';
import { joinShopRoom } from '../lib/realtime.js';
import { phoneNumber, text } from '../lib/validation.js';
import { currentUser, requireRole, requireUser } from '../middleware/auth.js';

const hasChanges = (body: object) => Object.values(body).some((value) => value !== undefined);

const shopBody = z.object({
  name: text(100).min(1, 'Enter a shop name'),
  phone: phoneNumber,
  address: text(300).min(1, 'Enter an address'),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  openingHours: text(300).min(1).nullable().optional(),
});

const shopChanges = shopBody
  .extend({ isOpen: z.boolean() })
  .partial()
  .refine(hasChanges, 'Nothing to update');

const serviceBody = z.object({
  name: text(100).min(1, 'Enter a service name'),
  // In kobo. The limit is ₦10,000,000, which fits in a Postgres integer.
  price: z.number().int().positive('Enter a price above zero').max(1_000_000_000, 'That price is too high'),
});

const serviceChanges = serviceBody
  .extend({ isActive: z.boolean() })
  .partial()
  .refine(hasChanges, 'Nothing to update');

const serviceParams = z.object({ id: z.uuid() });

export const myShopRouter = Router();

myShopRouter.use(requireUser, requireRole('shop_owner'));

myShopRouter.get('/', async (req, res) => {
  const shop = await getOwnedShop(currentUser(req));
  const shopServices = await db
    .select()
    .from(services)
    .where(eq(services.shopId, shop.id))
    .orderBy(asc(services.name), asc(services.id));
  res.json({ ...shop, services: shopServices });
});

myShopRouter.post('/', async (req, res) => {
  const body = shopBody.parse(req.body);
  const [shop] = await db
    .insert(shops)
    .values({ ...body, ownerId: currentUser(req).id })
    .onConflictDoNothing({ target: shops.ownerId })
    .returning();
  if (!shop) throw new AppError(409, 'CONFLICT', 'You already have a shop');
  joinShopRoom(shop.ownerId, shop.id);
  res.status(201).json(shop);
});

myShopRouter.patch('/', async (req, res) => {
  const body = shopChanges.parse(req.body);
  const { id } = await getOwnedShop(currentUser(req));
  const [shop] = await db.update(shops).set(body).where(eq(shops.id, id)).returning();
  res.json(shop);
});

myShopRouter.get('/orders', async (req, res) => {
  const shop = await getOwnedShop(currentUser(req));
  const shopOrders = await db
    .select({
      id: orders.id,
      status: orders.status,
      handoffType: orders.handoffType,
      total: orders.total,
      createdAt: orders.createdAt,
      customerName: users.name,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.customerId))
    .where(eq(orders.shopId, shop.id))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  res.json(shopOrders);
});

myShopRouter.post('/services', async (req, res) => {
  const body = serviceBody.parse(req.body);
  const shop = await getOwnedShop(currentUser(req));
  const [service] = await db
    .insert(services)
    .values({ ...body, shopId: shop.id })
    .returning();
  res.status(201).json(service);
});

myShopRouter.patch('/services/:id', async (req, res) => {
  const params = serviceParams.parse(req.params);
  const body = serviceChanges.parse(req.body);
  const { id } = await getOwnedService(currentUser(req), params.id);
  const [service] = await db.update(services).set(body).where(eq(services.id, id)).returning();
  res.json(service);
});

// Hides the service. The row stays because past orders will refer to it.
myShopRouter.delete('/services/:id', async (req, res) => {
  const params = serviceParams.parse(req.params);
  const { id } = await getOwnedService(currentUser(req), params.id);
  await db.update(services).set({ isActive: false }).where(eq(services.id, id));
  res.status(204).end();
});
