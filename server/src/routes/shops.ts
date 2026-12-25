import { and, asc, between, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { services, shopPhotos, shops } from '../db/schema.js';
import { boundingBox, distanceKm } from '../lib/distance.js';
import { AppError } from '../lib/errors.js';
import { text } from '../lib/validation.js';

const MAX_RESULTS = 100;

// Query values are text. min(1) stops an empty value from being read as 0.
const queryNumber = (min: number, max: number) =>
  z.string().trim().min(1).transform(Number).pipe(z.number().min(min).max(max));

const shopsQuery = z
  .object({
    // Matches the shop's name or address.
    q: text(100).optional(),
    lat: queryNumber(-90, 90).optional(),
    lng: queryNumber(-180, 180).optional(),
    // In km. Only used with a location.
    radius: queryNumber(1, 100).default(25),
  })
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), 'Send both lat and lng, or neither');

const shopParams = z.object({ id: z.uuid() });

// What anyone may see. The phone number is left out: customers get it once an order is accepted.
const publicColumns = {
  id: shops.id,
  name: shops.name,
  address: shops.address,
  lat: shops.lat,
  lng: shops.lng,
  openingHours: shops.openingHours,
  isOpen: shops.isOpen,
  // "shops.id" is written out because Drizzle would shorten it to "id", which means reviews.id here.
  averageRating: sql<number | null>`(select avg(rating)::float8 from reviews where reviews.shop_id = shops.id)`,
  reviewCount: sql<number>`(select count(*)::int from reviews where reviews.shop_id = shops.id)`,
  // Cloudinary's id for the shop front photo, or null. The client builds the image address from it.
  frontPhotoId: sql<string | null>`(select public_id from shop_photos where shop_photos.shop_id = shops.id and shop_photos.kind = 'front')`,
};

export const shopsRouter = Router();

function matchesText(q: string | undefined) {
  if (!q) return undefined;
  // Escaped so that % and _ are treated as ordinary characters.
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  return or(ilike(shops.name, pattern), ilike(shops.address, pattern));
}

// With a location: shops inside the radius, nearest first. Without one: all shops, by name.
// Paused shops are included, with isOpen: false.
shopsRouter.get('/', async (req, res) => {
  const { q, lat, lng, radius } = shopsQuery.parse(req.query);

  if (lat === undefined || lng === undefined) {
    const found = await db
      .select(publicColumns)
      .from(shops)
      .where(matchesText(q))
      .orderBy(asc(shops.name), asc(shops.id))
      .limit(MAX_RESULTS);
    res.json(found.map((shop) => ({ ...shop, distanceKm: null })));
    return;
  }

  const center = { lat, lng };
  const box = boundingBox(center, radius);

  const candidates = await db
    .select(publicColumns)
    .from(shops)
    .where(
      and(
        between(shops.lat, box.minLat, box.maxLat),
        between(shops.lng, box.minLng, box.maxLng),
        matchesText(q),
      ),
    );

  const nearby = candidates
    .map((shop) => ({ ...shop, distanceKm: distanceKm(center, shop) }))
    .filter((shop) => shop.distanceKm <= radius)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, MAX_RESULTS);

  res.json(nearby);
});

shopsRouter.get('/:id', async (req, res) => {
  const { id } = shopParams.parse(req.params);
  const [shop] = await db.select(publicColumns).from(shops).where(eq(shops.id, id));
  if (!shop) throw new AppError(404, 'NOT_FOUND', 'Shop not found');

  const activeServices = await db
    .select({ id: services.id, name: services.name, price: services.price })
    .from(services)
    .where(and(eq(services.shopId, id), eq(services.isActive, true)))
    .orderBy(asc(services.name), asc(services.id));

  const photos = await db
    .select({
      id: shopPhotos.id,
      kind: shopPhotos.kind,
      publicId: shopPhotos.publicId,
      width: shopPhotos.width,
      height: shopPhotos.height,
    })
    .from(shopPhotos)
    .where(eq(shopPhotos.shopId, id))
    .orderBy(asc(shopPhotos.createdAt), asc(shopPhotos.id));

  res.json({ ...shop, services: activeServices, photos });
});
