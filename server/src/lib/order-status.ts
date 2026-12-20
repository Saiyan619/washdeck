// The order state machine. Nothing else may change an order's status.
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import { orders, type OrderStatus, type Role, type User } from '../db/schema.js';
import { AppError } from './errors.js';
import { getOwnedOrder } from './ownership.js';
import { notifyOrderStatus } from './realtime.js';

export const transitions: { from: OrderStatus; to: OrderStatus; by: Role }[] = [
  { from: 'requested', to: 'accepted', by: 'shop_owner' },
  { from: 'requested', to: 'rejected', by: 'shop_owner' },
  { from: 'requested', to: 'cancelled', by: 'customer' },
  { from: 'accepted', to: 'in_progress', by: 'shop_owner' },
  { from: 'accepted', to: 'cancelled', by: 'customer' },
  { from: 'in_progress', to: 'ready', by: 'shop_owner' },
  { from: 'ready', to: 'completed', by: 'shop_owner' },
];

const readable = (status: OrderStatus) => status.replace('_', ' ');

export async function changeOrderStatus(user: User, orderId: string, to: OrderStatus) {
  await getOwnedOrder(user, orderId);

  const allowedFrom = transitions
    .filter((transition) => transition.to === to && transition.by === user.role)
    .map((transition) => transition.from);

  // The status check is part of the update, so two simultaneous changes can't both succeed.
  const [updated] = await db
    .update(orders)
    .set({ status: to })
    .where(and(eq(orders.id, orderId), inArray(orders.status, allowedFrom)))
    .returning();
  if (updated) {
    notifyOrderStatus(updated);
    return { id: updated.id, status: updated.status };
  }

  const { status } = await getOwnedOrder(user, orderId);
  throw new AppError(409, 'CONFLICT', `This order is ${readable(status)}, so it can't be changed to ${readable(to)}`);
}
