// Change tables here, then run "npm run db:push".
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['customer', 'shop_owner']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkId: text('clerk_id').notNull().unique(),
  // Null until the user chooses one, then locked.
  role: userRole('role'),
  name: text('name'),
  phone: text('phone'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const shops = pgTable(
  'shops',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Unique: one shop per owner.
    ownerId: uuid('owner_id')
      .notNull()
      .unique()
      .references(() => users.id),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    openingHours: text('opening_hours'),
    isOpen: boolean('is_open').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('shops_lat_lng_idx').on(table.lat, table.lng)],
);

export const services = pgTable(
  'services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shopId: uuid('shop_id')
      .notNull()
      .references(() => shops.id),
    name: text('name').notNull(),
    // In kobo (₦1 = 100 kobo).
    price: integer('price').notNull(),
    // Services are hidden, never deleted.
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [index('services_shop_id_idx').on(table.shopId)],
);

export const photoKind = pgEnum('photo_kind', ['front', 'owner', 'work']);

// Photos live in Cloudinary. A shop has at most 1 front, 1 owner and 3 work photos (5 in all).
// The database allows only one front and one owner photo. The server checks the 3 and 5 limits
// in a transaction that locks the shop row first.
export const shopPhotos = pgTable(
  'shop_photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shopId: uuid('shop_id')
      .notNull()
      .references(() => shops.id),
    kind: photoKind('kind').notNull(),
    // Cloudinary's id for the image, e.g. washdeck/shops/<shopId>/<uuid>.
    publicId: text('public_id').notNull().unique(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('shop_photos_shop_id_idx').on(table.shopId),
    uniqueIndex('shop_photos_one_front_or_owner_idx')
      .on(table.shopId, table.kind)
      .where(sql`${table.kind} in ('front', 'owner')`),
  ],
);

export const orderStatus = pgEnum('order_status', [
  'requested',
  'accepted',
  'rejected',
  'in_progress',
  'ready',
  'completed',
  'cancelled',
]);

export const handoffType = pgEnum('handoff_type', ['drop_off', 'shop_collects']);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id),
    shopId: uuid('shop_id')
      .notNull()
      .references(() => shops.id),
    status: orderStatus('status').notNull().default('requested'),
    handoffType: handoffType('handoff_type').notNull(),
    note: text('note'),
    // In kobo. An estimate: the final price is agreed offline.
    total: integer('total').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('orders_shop_id_status_idx').on(table.shopId, table.status),
    index('orders_customer_id_idx').on(table.customerId),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id),
    // Copied when the order is placed, so later changes to the service don't affect it.
    nameSnapshot: text('name_snapshot').notNull(),
    unitPriceSnapshot: integer('unit_price_snapshot').notNull(),
    quantity: integer('quantity').notNull(),
  },
  (table) => [
    index('order_items_order_id_idx').on(table.orderId),
    check('order_items_quantity_check', sql`${table.quantity} > 0`),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Unique: one review per order.
    orderId: uuid('order_id')
      .notNull()
      .unique()
      .references(() => orders.id),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id),
    shopId: uuid('shop_id')
      .notNull()
      .references(() => shops.id),
    rating: smallint('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('reviews_shop_id_idx').on(table.shopId),
    check('reviews_rating_check', sql`${table.rating} between 1 and 5`),
  ],
);

export type Order = typeof orders.$inferSelect;
export type OrderStatus = Order['status'];
export type Shop = typeof shops.$inferSelect;
export type Service = typeof services.$inferSelect;
export type User = typeof users.$inferSelect;
export type ShopPhoto = typeof shopPhotos.$inferSelect;
export type PhotoKind = (typeof photoKind.enumValues)[number];
export type Role = (typeof userRole.enumValues)[number];
