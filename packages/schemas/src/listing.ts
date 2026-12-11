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

/** Deal ho gayi to status: rent/lease/PG → "rented", baaki → "sold" */
export const closedStatusFor = (type: ListingType): 'sold' | 'rented' =>
  isRentalListing(type) ? 'rented' : 'sold';

/** Sale + Rent dono wali listing → "sold" aur "rented" dono ho sakti hai */
export const closedStatusesFor = (types: readonly ListingType[]): ('sold' | 'rented')[] =>
  (['sold', 'rented'] as const).filter((s) => types.some((t) => closedStatusFor(t) === s));

export const hasRentalListing = (types: readonly ListingType[]) => types.some(isRentalListing);
/** Kisi bhi type mein BHK / furnishing lagta hai (flat, house…) */
export const hasResidentialUnit = (types: readonly PropertyType[]) => types.some(isResidentialUnit);
/** Sirf plot / zameen (floor, BHK nahi) */
export const isLandOnly = (types: readonly PropertyType[]) =>
  types.length > 0 && types.every(isLand);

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

/** Apne server pe upload hui photo (`/uploads/…`) ya kisi CDN ka https link */
export const listingPhotoSchema = z.object({
  url: z
    .string()
    .max(500)
    .refine((u) => /^\/uploads\/[\w.-]+$/.test(u) || /^https:\/\//.test(u), 'Invalid photo URL'),
  width: z.int().positive().optional(),
  height: z.int().positive().optional(),
});
export type ListingPhotoInput = z.output<typeof listingPhotoSchema>;

export const MAX_LISTING_PHOTOS = 20;

/** Ek listing kai tarah se di ja sakti hai — har ek ki apni price (Sale ₹1.85 Cr + Rent ₹45,000/month) */
export const listingOfferSchema = z.object({
  listingType: z.enum(LISTING_TYPES),
  /** Sale / resale: total; rent / lease / PG: har mahine */
  price: z.int().positive(),
  /** Sirf rent / lease / PG */
  securityDeposit: rupees.optional(),
});
export type ListingOfferInput = z.input<typeof listingOfferSchema>;

const unique = <T>(list: readonly T[]) => new Set(list).size === list.length;

/**
 * Kaunse types ek saath chun sakte hain. Alag function — wizard ka pehla step bhi yahi chalata hai
 * (poore form ki validation baaki fields bharne ke baad hi ye rules chalati hai).
 */
export function listingTypeIssues(
  listingTypes: readonly ListingType[],
  propertyTypes: readonly PropertyType[],
): { listingTypes?: string; propertyTypes?: string } {
  const out: { listingTypes?: string; propertyTypes?: string } = {};
  if (!unique(listingTypes)) out.listingTypes = 'Each listing type can be chosen only once';
  else if (listingTypes.includes('sale') && listingTypes.includes('resale'))
    out.listingTypes = 'Choose either Sale or Resale, not both';
  const land = propertyTypes.filter(isLand).length;
  if (!unique(propertyTypes)) out.propertyTypes = 'Each property type can be chosen only once';
  else if (land && land < propertyTypes.length)
    out.propertyTypes = 'Plots and land cannot be combined with built property types';
  return out;
}

export const createListingSchema = z
  .object({
    /** Pehla offer = main (card pe sabse pehle) */
    offers: z.array(listingOfferSchema).min(1).max(LISTING_TYPES.length),
    /** Ek se zyada (Shop + Office). Plot / zameen built types ke saath nahi */
    propertyTypes: z.array(z.enum(PROPERTY_TYPES)).min(1).max(PROPERTY_TYPES.length),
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
    isNegotiable: z.boolean().default(false),
    maintenanceMonthly: rupees.optional(),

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
    photos: z.array(listingPhotoSchema).max(MAX_LISTING_PHOTOS).default([]),
  })
  .superRefine((l, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    const listingTypes = l.offers.map((o) => o.listingType);
    const typeIssues = listingTypeIssues(listingTypes, l.propertyTypes);
    if (typeIssues.listingTypes) issue('offers', typeIssues.listingTypes);
    if (typeIssues.propertyTypes) issue('propertyTypes', typeIssues.propertyTypes);

    if (hasResidentialUnit(l.propertyTypes) && l.bhk === undefined) {
      issue('bhk', 'BHK is required for this property type');
    }
    if (isLandOnly(l.propertyTypes)) {
      if (l.bhk !== undefined) issue('bhk', 'Plots and land cannot have a BHK');
      if (l.floor !== undefined) issue('floor', 'Plots and land cannot have a floor');
    }
    if (l.floor !== undefined && l.totalFloors !== undefined && l.floor > l.totalFloors) {
      issue('floor', 'Floor cannot be higher than total floors');
    }
    l.offers.forEach((o, i) => {
      if (!isRentalListing(o.listingType) && o.securityDeposit !== undefined)
        ctx.addIssue({
          code: 'custom',
          path: ['offers', i, 'securityDeposit'],
          message: 'Security deposit only applies to rent, lease or PG',
        });
    });
    if (!hasRentalListing(listingTypes) && l.preferredTenants !== undefined) {
      issue('preferredTenants', 'Tenant preference only applies to rent, lease or PG');
    }
    if (l.possession === 'under_construction' && !l.possessionDate) {
      issue('possessionDate', 'Possession date is required for under-construction property');
    }
  });

export type CreateListingInput = z.input<typeof createListingSchema>;
export type CreateListing = z.output<typeof createListingSchema>;

/**
 * Purana format (ek `listingType` + `price` + `securityDeposit`, ek `propertyType`) → naya (offers, propertyTypes).
 * Phone pe purana app abhi bhi chal raha ho to bhi post / edit na toote. Naya format aaye to waisa hi.
 */
export function upgradeLegacyListingInput(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const { listingType, price, securityDeposit, propertyType, ...rest } = body as Record<
    string,
    unknown
  >;
  const next: Record<string, unknown> = { ...rest };
  if (next.offers === undefined && listingType !== undefined)
    next.offers = [
      { listingType, price, ...(securityDeposit !== undefined && { securityDeposit }) },
    ];
  if (next.propertyTypes === undefined && propertyType !== undefined)
    next.propertyTypes = [propertyType];
  return next;
}

/** API ka body: purana ya naya format, dono */
export const createListingRequestSchema = z.preprocess(
  upgradeLegacyListingInput,
  createListingSchema,
);
