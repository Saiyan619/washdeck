import { ApiError } from './api';
import type { PhotoKind, ShopPhoto } from './shop';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.8;

// Cloudinary resizes and crops on the fly, and f_auto,q_auto sends a light WebP or AVIF file.
// The 2x address is for sharp screens.
export function photoSrc(publicId: string, width: number, height: number) {
  const url = (scale: number) =>
    `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto,c_fill,w_${width * scale},h_${height * scale}/${publicId}`;
  return { src: url(1), srcSet: `${url(1)} 1x, ${url(2)} 2x` };
}

// The whole photo, uncropped, for opening on its own.
export const fullPhotoUrl = (publicId: string) =>
  `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto,c_limit,w_${MAX_SIDE},h_${MAX_SIDE}/${publicId}`;

// Phone photos are often 4–10 MB. This makes them at most 1600 px on the long side, as a JPEG of a
// few hundred KB, so uploads are quick on mobile data.
async function shrink(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    // from-image turns the photo the right way up, as the camera held it.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ApiError(400, "This file can't be opened as a photo. Choose a JPG or PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency, so see-through parts of a PNG become white instead of black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new ApiError(400, "This photo couldn't be prepared. Try another one.");
  return blob;
}

type Api = <T>(path: string, options?: { method?: 'POST'; body?: unknown }) => Promise<T>;
type SignedUpload = {
  uploadUrl: string;
  fields: Record<string, string | number>;
};

// Shrinks the photo, sends it straight to Cloudinary with the server's signature, then saves it.
export async function uploadShopPhoto(api: Api, kind: PhotoKind, file: File): Promise<ShopPhoto> {
  const photo = await shrink(file);
  const { uploadUrl, fields } = await api<SignedUpload>('/my-shop/photos/sign', { method: 'POST', body: { kind } });

  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
  form.append('file', photo, 'photo.jpg');
  let uploaded: Response;
  try {
    uploaded = await fetch(uploadUrl, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ApiError(0, "The photo didn't upload. Check your connection and try again.");
  }
  if (!uploaded.ok) throw new ApiError(uploaded.status, "The photo didn't upload. Try again.");

  return api<ShopPhoto>('/my-shop/photos', {
    method: 'POST',
    body: { kind, publicId: fields.public_id },
  });
}
