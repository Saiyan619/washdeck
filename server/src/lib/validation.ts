import { z } from 'zod';

// All text from users goes through this. Postgres can't store the null character, so refuse it here.
export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !value.includes('\0'), 'This text contains a character that is not allowed');

export const phoneNumber = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number');
