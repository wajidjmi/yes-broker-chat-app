import { z } from 'zod';
import { latLngSchema, pincodeSchema } from './common';
import {
  AREA_KINDS,
  AREA_UNITS,
  FACINGS,
  FURNISHINGS,
  LAND_TYPES,
  LISTING_TYPES,
  OWNERSHIP_TYPES,
  POSSESSION_STATUSES,
  PROPERTY_TYPES,
  RENTAL_LISTING_TYPES,
  RESIDENTIAL_UNIT_TYPES,
  TENANT_PREFERENCES,
  type ListingType,
  type PropertyType,
} from './enums';

const isIn = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

export const isRentalListing = (type: ListingType) => isIn(RENTAL_LISTING_TYPES, type);
export const isResidentialUnit = (type: PropertyType) => isIn(RESIDENTIAL_UNIT_TYPES, type);
export const isLand = (type: PropertyType) => isIn(LAND_TYPES, type);

const rupees = z.int().nonnegative();

export const listingLocationSchema = latLngSchema.and(
  z.object({
    address: z.string().trim().min(5).max(300),
    locality: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100),
    pincode: pincodeSchema,
    landmark: z.string().trim().max(150).optional(),
  }),
);

export const createListingSchema = z
  .object({
    listingType: z.enum(LISTING_TYPES),
    propertyType: z.enum(PROPERTY_TYPES),
    title: z.string().trim().min(10).max(120),
    description: z.string().trim().max(5000).optional(),

    /** 0 = 1RK */
    bhk: z.int().min(0).max(10).optional(),
    area: z.object({
      value: z.number().positive(),
      unit: z.enum(AREA_UNITS),
      kind: z.enum(AREA_KINDS),
    }),
    plotDimensions: z
      .object({ lengthFt: z.number().positive(), widthFt: z.number().positive() })
      .optional(),

    /** -1 = basement, 0 = ground */
    floor: z.int().min(-2).max(200).optional(),
    totalFloors: z.int().min(1).max(200).optional(),
    hasLift: z.boolean().optional(),

    roadWidthFt: z.number().positive().max(500).optional(),
    isCornerPlot: z.boolean().default(false),
    facing: z.enum(FACINGS).optional(),

    /** Sale mein total price, rent/lease/pg mein monthly rent — rupaye mein */
    price: z.int().positive(),
    isNegotiable: z.boolean().default(false),
    maintenanceMonthly: rupees.optional(),
    securityDeposit: rupees.optional(),

    furnishing: z.enum(FURNISHINGS).optional(),
    possession: z.enum(POSSESSION_STATUSES).optional(),
    possessionDate: z.iso.date().optional(),
    ownership: z.enum(OWNERSHIP_TYPES).optional(),
    propertyAgeYears: z.int().min(0).max(200).optional(),
    reraNumber: z.string().trim().max(50).optional(),
    parkingCount: z.int().min(0).max(50).optional(),

    availableFrom: z.iso.date().optional(),
    preferredTenants: z.array(z.enum(TENANT_PREFERENCES)).min(1).optional(),
    petsAllowed: z.boolean().optional(),

    location: listingLocationSchema,
  })
  .superRefine((l, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (isResidentialUnit(l.propertyType) && l.bhk === undefined) {
      issue('bhk', 'Is property type ke liye BHK batana zaroori hai');
    }
    if (isLand(l.propertyType)) {
      if (l.bhk !== undefined) issue('bhk', 'Plot/land mein BHK nahi hota');
      if (l.floor !== undefined) issue('floor', 'Plot/land mein floor nahi hota');
    }
    if (l.floor !== undefined && l.totalFloors !== undefined && l.floor > l.totalFloors) {
      issue('floor', 'Floor, total floors se zyada nahi ho sakta');
    }
    if (!isRentalListing(l.listingType)) {
      if (l.securityDeposit !== undefined)
        issue('securityDeposit', 'Deposit sirf rent/lease/PG mein hota hai');
      if (l.preferredTenants !== undefined)
        issue('preferredTenants', 'Tenant preference sirf rent/lease/PG mein hoti hai');
    }
    if (l.possession === 'under_construction' && !l.possessionDate) {
      issue('possessionDate', 'Under construction ke liye possession date daalo');
    }
  });

export type CreateListingInput = z.input<typeof createListingSchema>;
export type CreateListing = z.output<typeof createListingSchema>;
