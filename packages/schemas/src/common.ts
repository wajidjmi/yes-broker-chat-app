import { z } from 'zod';

// India ka rough bounding box — lat/lng ulta bhar dene jaisi galti yahin pakdi jaati hai
export const INDIA_BOUNDS = { minLat: 6, maxLat: 37.5, minLng: 68, maxLng: 97.5 } as const;

export const latLngSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .refine(
    ({ lat, lng }) =>
      lat >= INDIA_BOUNDS.minLat &&
      lat <= INDIA_BOUNDS.maxLat &&
      lng >= INDIA_BOUNDS.minLng &&
      lng <= INDIA_BOUNDS.maxLng,
    { message: 'Location is outside India (are lat/lng swapped?)' },
  );

/** "+91 98765-43210", "09876543210", "9876543210" → "+919876543210" */
export const indianPhoneSchema = z
  .string()
  .transform((raw) => raw.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'))
  .transform((digits) => `+91${digits}`);

export const pincodeSchema = z.string().regex(/^[1-9]\d{5}$/, 'Pincode must be 6 digits');

/** Apne server pe upload hui file (`/uploads/…`) ya kisi CDN ka https link — koi bhi bahar ka http / script link nahi */
export const mediaUrlSchema = z
  .string()
  .max(500)
  .refine((u) => /^\/uploads\/[\w.-]+$/.test(u) || /^https:\/\//.test(u), 'Invalid photo URL');
