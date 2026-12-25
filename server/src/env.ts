import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  // Browsers send the origin without a trailing slash, so one typed by mistake is dropped.
  CLIENT_ORIGIN: z.url().transform((url) => new URL(url).origin),
  // Per user. The defaults are well above normal use.
  WRITES_PER_MINUTE: z.coerce.number().int().positive().default(30),
  ORDERS_PER_10_MINUTES: z.coerce.number().int().positive().default(10),
  DATABASE_URL: z.string().min(1),
  CLERK_PUBLISHABLE_KEY: z.string().startsWith('pk_'),
  CLERK_SECRET_KEY: z.string().startsWith('sk_'),
  // Shop photos. The secret never leaves the server.
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  process.exit(1);
}

export const env = result.data;
