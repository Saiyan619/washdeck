// The only place that decides whether something belongs to a user.
// Failures are 404, not 403, so ids can't be probed.
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { orders, services, shops, type Order, type Service, type Shop, type User } from '../db/schema.js';
import { AppError } from './errors.js';

export async function getOwnedShop(user: User): Promise<Shop> {
  const [shop] = await db.select().from(shops).where(eq(shops.ownerId, user.id));
  if (!shop) throw new AppError(404, 'NOT_FOUND', 'You have not set up a shop yet');
  return shop;
}

export async function getOwnedService(user: User, serviceId: string): Promise<Service> {
  const shop = await getOwnedShop(user);
  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.shopId, shop.id)));
  if (!service) throw new AppError(404, 'NOT_FOUND', 'Service not found');
  return service;
}

// A customer owns the orders they placed. A shop owner owns the orders sent to their shop.
export async function getOwnedOrder(user: User, orderId: string): Promise<Order> {
  const belongsToUser =
    user.role === 'shop_owner'
      ? eq(orders.shopId, (await getOwnedShop(user)).id)
      : eq(orders.customerId, user.id);
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), belongsToUser));
  if (!order) throw new AppError(404, 'NOT_FOUND', 'Order not found');
  return order;
}
