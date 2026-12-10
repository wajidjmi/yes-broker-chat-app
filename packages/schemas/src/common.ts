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
    { message: 'Location India ke bahar hai (lat/lng ulta to nahi bhara?)' },
  );

/** "+91 98765-43210", "09876543210", "9876543210" → "+919876543210" */
export const indianPhoneSchema = z
  .string()
  .transform((raw) => raw.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number daalo'))
  .transform((digits) => `+91${digits}`);

export const pincodeSchema = z.string().regex(/^[1-9]\d{5}$/, 'Pincode 6 digit ka hona chahiye');
