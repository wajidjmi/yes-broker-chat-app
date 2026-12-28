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

/**
 * Sirf apne server pe upload hui file (`/uploads/…`). Bahar ka koi bhi link nahi — warna kisi ki chat / feed
 * mein "tracking photo" daal ke dekhne wale ka IP aur padhne ka time pata chal jaata.
 * S3 + CDN aane pe yahan sirf apna CDN host allow karna.
 */
export const mediaUrlSchema = z
  .string()
  .max(500)
  .regex(/^\/uploads\/[\w-]+\.(jpe?g|png|webp)$/i, 'Invalid photo URL');
