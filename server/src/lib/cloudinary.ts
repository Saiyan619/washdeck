// Shop photos are uploaded by the browser straight to Cloudinary, using a signature from here.
// The server then checks the upload before saving it. The API secret never leaves the server.
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../env.js';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_FORMATS = 'jpg,png,webp';

export const shopPhotoFolder = (shopId: string) => `washdeck/shops/${shopId}`;

// Everything the browser needs to send one file to Cloudinary. Cloudinary rejects the upload if
// any signed value is changed, so the browser can't pick its own public id or file type.
export function signUpload(publicId: string) {
  const timestamp = Math.round(Date.now() / 1000);
  const signed = { public_id: publicId, timestamp, allowed_formats: ALLOWED_FORMATS };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: {
      ...signed,
      api_key: env.CLOUDINARY_API_KEY,
      signature: cloudinary.utils.api_sign_request(signed, env.CLOUDINARY_API_SECRET),
    },
  };
}

export type UploadedImage = { width: number; height: number; bytes: number; isImage: boolean };

// Null when nothing was uploaded under that id.
export async function findUpload(publicId: string): Promise<UploadedImage | null> {
  try {
    const found = await cloudinary.api.resource(publicId);
    return {
      width: found.width,
      height: found.height,
      bytes: found.bytes,
      isImage: found.resource_type === 'image',
    };
  } catch (err) {
    if ((err as { error?: { http_code?: number } }).error?.http_code === 404) return null;
    throw err;
  }
}

// Removing an image must not fail the request that asked for it: the row is already gone,
// and a stray image in Cloudinary is harmless.
export async function deleteUpload(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error(`Could not delete ${publicId} from Cloudinary`, err);
  }
}
