import { randomUUID } from 'node:crypto';
import { asc, desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { orders, photoKind, services, shopPhotos, shops, users, type ShopPhoto } from '../db/schema.js';
import { deleteUpload, findUpload, MAX_PHOTO_BYTES, shopPhotoFolder, signUpload } from '../lib/cloudinary.js';
import { AppError } from '../lib/errors.js';
import { getOwnedPhoto, getOwnedService, getOwnedShop } from '../lib/ownership.js';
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

// 1 front, 1 owner and up to 3 work photos: 5 in all.
const MAX_WORK_PHOTOS = 3;
const MAX_PHOTOS = 5;

const photoKindBody = z.object({ kind: z.enum(photoKind.enumValues) });
const photoBody = photoKindBody.extend({ publicId: text(200).min(1) });
const photoParams = z.object({ id: z.uuid() });

const photoColumns = {
  id: shopPhotos.id,
  kind: shopPhotos.kind,
  publicId: shopPhotos.publicId,
  width: shopPhotos.width,
  height: shopPhotos.height,
};

// Throws if a new photo of this kind would go over the limits. A new front or owner photo
// replaces the old one, so it only counts if the shop has none yet.
function checkRoom(photos: Pick<ShopPhoto, 'kind'>[], kind: ShopPhoto['kind']) {
  const full = () => new AppError(409, 'CONFLICT', 'Your shop already has the most photos allowed');
  if (kind === 'work') {
    if (photos.filter((photo) => photo.kind === 'work').length >= MAX_WORK_PHOTOS) {
      throw new AppError(409, 'CONFLICT', `You can add up to ${MAX_WORK_PHOTOS} work photos. Remove one first.`);
    }
    if (photos.length >= MAX_PHOTOS) throw full();
    return;
  }
  if (!photos.some((photo) => photo.kind === kind) && photos.length >= MAX_PHOTOS) throw full();
}

export const myShopRouter = Router();

myShopRouter.use(requireUser, requireRole('shop_owner'));

myShopRouter.get('/', async (req, res) => {
  const shop = await getOwnedShop(currentUser(req));
  const shopServices = await db
    .select()
    .from(services)
    .where(eq(services.shopId, shop.id))
    .orderBy(asc(services.name), asc(services.id));
  const photos = await db
    .select(photoColumns)
    .from(shopPhotos)
    .where(eq(shopPhotos.shopId, shop.id))
    .orderBy(asc(shopPhotos.createdAt), asc(shopPhotos.id));
  res.json({ ...shop, services: shopServices, photos });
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

// Step 1 of adding a photo: permission to upload one file to Cloudinary, under a name the server picks.
myShopRouter.post('/photos/sign', async (req, res) => {
  const { kind } = photoKindBody.parse(req.body);
  const shop = await getOwnedShop(currentUser(req));
  const photos = await db.select({ kind: shopPhotos.kind }).from(shopPhotos).where(eq(shopPhotos.shopId, shop.id));
  // Checked again when saving. This only saves an upload that would be refused anyway.
  checkRoom(photos, kind);
  res.json(signUpload(`${shopPhotoFolder(shop.id)}/${randomUUID()}`));
});

// Step 2: save the uploaded photo to the shop.
myShopRouter.post('/photos', async (req, res) => {
  const { kind, publicId } = photoBody.parse(req.body);
  const shop = await getOwnedShop(currentUser(req));

  // Only names the server could have signed for this shop.
  const ownName = new RegExp(`^${shopPhotoFolder(shop.id)}/[0-9a-f-]{36}$`);
  if (!ownName.test(publicId)) throw new AppError(400, 'BAD_REQUEST', 'That photo does not belong to your shop');

  const upload = await findUpload(publicId);
  if (!upload) throw new AppError(400, 'BAD_REQUEST', 'The photo did not finish uploading. Try again.');
  if (!upload.isImage || upload.bytes > MAX_PHOTO_BYTES) {
    await deleteUpload(publicId);
    throw new AppError(400, 'BAD_REQUEST', 'Choose a photo smaller than 5 MB');
  }

  let replaced: ShopPhoto | undefined;
  let alreadySaved = false;
  let photo: ShopPhoto;
  try {
    photo = await db.transaction(async (tx) => {
      // Locking the shop row makes simultaneous saves for one shop wait their turn,
      // so the counts below can't change before the insert.
      await tx.select({ id: shops.id }).from(shops).where(eq(shops.id, shop.id)).for('update');
      const photos = await tx.select().from(shopPhotos).where(eq(shopPhotos.shopId, shop.id));
      if (photos.some((existing) => existing.publicId === publicId)) {
        alreadySaved = true;
        throw new AppError(409, 'CONFLICT', 'That photo is already saved');
      }
      checkRoom(photos, kind);
      replaced = kind === 'work' ? undefined : photos.find((existing) => existing.kind === kind);
      if (replaced) await tx.delete(shopPhotos).where(eq(shopPhotos.id, replaced.id));
      const [saved] = await tx
        .insert(shopPhotos)
        .values({ shopId: shop.id, kind, publicId, width: upload.width, height: upload.height })
        .returning();
      return saved!;
    });
  } catch (err) {
    // A refused upload is removed, unless it is the one already saved.
    if (!alreadySaved) await deleteUpload(publicId);
    throw err;
  }

  if (replaced) await deleteUpload(replaced.publicId);
  const { id, width, height } = photo;
  res.status(201).json({ id, kind, publicId, width, height });
});

myShopRouter.delete('/photos/:id', async (req, res) => {
  const params = photoParams.parse(req.params);
  const photo = await getOwnedPhoto(currentUser(req), params.id);
  await db.delete(shopPhotos).where(eq(shopPhotos.id, photo.id));
  await deleteUpload(photo.publicId);
  res.status(204).end();
});
