// Live notifications. They only say that something changed: clients reload it over REST.
import type { Server as HttpServer } from 'node:http';
import { verifyToken } from '@clerk/express';
import { eq } from 'drizzle-orm';
import { Server } from 'socket.io';
import { z } from 'zod';
import { db } from '../db/index.js';
import { shops, type Order } from '../db/schema.js';
import { env } from '../env.js';
import { findOrCreateUser } from '../middleware/auth.js';

type OrderEvent = Pick<Order, 'id' | 'status'>;

type ServerToClientEvents = {
  'order:new': (order: OrderEvent) => void;
  'order:status': (order: OrderEvent) => void;
};

const handshake = z.object({ token: z.string().min(1) });

const userRoom = (userId: string) => `user:${userId}`;
const shopRoom = (shopId: string) => `shop:${shopId}`;

// Unset until the server starts, so the API also works without it, as in most tests.
let io: Server<Record<string, never>, ServerToClientEvents> | undefined;

async function roomsFor(token: string): Promise<string[]> {
  const { sub: clerkId } = await verifyToken(token, {
    secretKey: env.CLERK_SECRET_KEY,
    authorizedParties: [env.CLIENT_ORIGIN],
  });
  if (!clerkId) throw new Error('Token has no user');

  const user = await findOrCreateUser(clerkId);
  if (!user.role) throw new Error('User has no role');
  if (user.role === 'customer') return [userRoom(user.id)];

  // An owner also gets a personal room, so joinShopRoom can find them when they create a shop.
  const [shop] = await db.select({ id: shops.id }).from(shops).where(eq(shops.ownerId, user.id));
  return shop ? [userRoom(user.id), shopRoom(shop.id)] : [userRoom(user.id)];
}

export function startRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: env.CLIENT_ORIGIN } });

  // The token is checked here only. An expired token doesn't end a connection that is already open.
  io.use(async (socket, next) => {
    try {
      const { token } = handshake.parse(socket.handshake.auth);
      await socket.join(await roomsFor(token));
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  return io;
}

export function joinShopRoom(ownerId: string, shopId: string) {
  io?.in(userRoom(ownerId)).socketsJoin(shopRoom(shopId));
}

export function notifyNewOrder({ id, status, shopId }: Order) {
  io?.to(shopRoom(shopId)).emit('order:new', { id, status });
}

// Goes to both sides, so a shop also hears about a cancellation.
export function notifyOrderStatus({ id, status, shopId, customerId }: Order) {
  io?.to([shopRoom(shopId), userRoom(customerId)]).emit('order:status', { id, status });
}
