import { z } from 'zod';
import {
  LAND_TYPES,
  LISTING_TYPES,
  PROPERTY_TYPES,
  RESIDENTIAL_UNIT_TYPES,
  USER_ROLES,
  type AreaKind,
  type AreaUnit,
  type Facing,
  type Furnishing,
  type ListingStatus,
  type ListingType,
  type OwnershipType,
  type PossessionStatus,
  type PropertyType,
  type TenantPreference,
  type UserRole,
} from './enums';

// Server se app ko listing kis shape mein milti hai — API, mobile aur web sab yahi use karte hain.

export interface ListingPoster {
  id: string;
  name: string | null;
  role: UserRole | null;
}

export interface ListingPhoto {
  /** `/uploads/…` (API_URL lagao) ya https */
  url: string;
  width: number | null;
  height: number | null;
}

/** Ek listing type ki price (Sale ₹1.85 Cr, Rent ₹45,000/month…) */
export interface ListingOffer {
  listingType: ListingType;
  price: number;
  /** Rent mein bhi area se nikalta hai; app sirf sale pe dikhata hai */
  pricePerSqft: number;
  securityDeposit: number | null;
}

/** Feed / search list mein ek card */
export interface ListingCard {
  id: string;
  status: ListingStatus;
  /**
   * Card pe dikhne wala offer: search mein Rent filter ho to rent wala, warna pehla.
   * (`price`, `pricePerSqft` bhi isi ke.) Saare offers `offers` mein.
   */
  listingType: ListingType;
  offers: ListingOffer[];
  /** Pehla property type (title / icon ke liye); saare `propertyTypes` mein */
  propertyType: PropertyType;
  propertyTypes: PropertyType[];
  title: string;
  bhk: number | null;
  areaValue: number;
  areaUnit: AreaUnit;
  areaKind: AreaKind;
  areaSqft: number;
  floor: number | null;
  totalFloors: number | null;
  price: number;
  pricePerSqft: number;
  isNegotiable: boolean;
  locality: string;
  city: string;
  location: { lat: number; lng: number };
  coverPhoto: ListingPhoto | null;
  photoCount: number;
  postedBy: ListingPoster;
  /** ISO */
  createdAt: string;
  /** Sirf jab "paas mein" search ho */
  distanceKm: number | null;
}

/** Listing detail screen — card + baaki saari details */
export interface ListingDetail extends ListingCard {
  description: string | null;
  plotDimensions: { lengthFt: number; widthFt: number } | null;
  hasLift: boolean | null;
  roadWidthFt: number | null;
  isCornerPlot: boolean;
  facing: Facing | null;
  maintenanceMonthly: number | null;
  /** Dikhne wale offer ka deposit (har offer ka `offers` mein) */
  securityDeposit: number | null;
  furnishing: Furnishing | null;
  possession: PossessionStatus | null;
  possessionDate: string | null;
  ownership: OwnershipType | null;
  propertyAgeYears: number | null;
  reraNumber: string | null;
  parkingCount: number | null;
  availableFrom: string | null;
  preferredTenants: TenantPreference[] | null;
  petsAllowed: boolean | null;
  address: string;
  pincode: string;
  landmark: string | null;
  photos: ListingPhoto[];
}

export interface ListingsPage {
  items: ListingCard[];
  /** Agle page ke liye; null = aur nahi */
  nextCursor: string | null;
  /** Kitni listings mili (sirf pehle page pe; agle pages pe null) */
  total: number | null;
}

/** Profile C: meri listing + uska performance */
export interface MyListing extends ListingCard {
  viewsCount: number;
  /** Is listing se kitni chats shuru hui */
  leadsCount: number;
}

// ---------- Home ki categories (Buy / Rent / Plot / Shop / PG) ----------

export const FEED_CATEGORIES = ['buy', 'rent', 'plot', 'commercial', 'pg'] as const;
export type FeedCategory = (typeof FEED_CATEGORIES)[number];

/** Category → kaunsi listings. Ek jagah, taaki app aur server ka matlab same rahe. */
export const FEED_CATEGORY_FILTERS: Record<
  FeedCategory,
  { listingTypes?: readonly ListingType[]; propertyTypes?: readonly PropertyType[] }
> = {
  buy: { listingTypes: ['sale', 'resale'], propertyTypes: RESIDENTIAL_UNIT_TYPES },
  rent: { listingTypes: ['rent', 'lease'], propertyTypes: RESIDENTIAL_UNIT_TYPES },
  plot: { propertyTypes: LAND_TYPES },
  commercial: { propertyTypes: ['shop', 'office', 'warehouse'] },
  pg: { listingTypes: ['pg'] },
};

export const LISTINGS_PAGE_MAX = 50;

export const LISTING_SORTS = ['newest', 'price_asc', 'price_desc'] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];

/** Query string mein list: `bhk=2,3` → [2, 3] */
const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v),
    z.array(item).min(1).max(20),
  );
const queryBool = z.preprocess(
  (v) => (v === 'true' ? true : v === 'false' ? false : v),
  z.boolean(),
);

/** 5 = "5+" BHK */
export const MAX_BHK_FILTER = 5;

export const listListingsQuerySchema = z
  .object({
    category: z.enum(FEED_CATEGORIES).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    /** Title / locality / city mein dhoondho */
    q: z.string().trim().min(1).max(100).optional(),
    /** "Paas mein": lat + lng dono saath */
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().positive().max(200).default(25),

    // Search A ke filters
    listingTypes: csv(z.enum(LISTING_TYPES)).optional(),
    propertyTypes: csv(z.enum(PROPERTY_TYPES)).optional(),
    bhk: csv(z.coerce.number().int().min(0).max(MAX_BHK_FILTER)).optional(),
    minPrice: z.coerce.number().int().nonnegative().optional(),
    maxPrice: z.coerce.number().int().positive().optional(),
    minAreaSqft: z.coerce.number().nonnegative().optional(),
    maxAreaSqft: z.coerce.number().positive().optional(),
    postedBy: csv(z.enum(USER_ROLES)).optional(),
    readyToMove: queryBool.optional(),
    sort: z.enum(LISTING_SORTS).default('newest'),

    cursor: z.string().max(300).optional(),
    limit: z.coerce.number().int().min(1).max(LISTINGS_PAGE_MAX).default(20),
  })
  .refine((q) => (q.lat === undefined) === (q.lng === undefined), {
    message: 'lat and lng are both required',
    path: ['lat'],
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'Min price cannot be more than max price',
    path: ['minPrice'],
  })
  .refine(
    (q) =>
      q.minAreaSqft === undefined || q.maxAreaSqft === undefined || q.minAreaSqft <= q.maxAreaSqft,
    { message: 'Min area cannot be more than max area', path: ['minAreaSqft'] },
  );
export type ListListingsQuery = z.output<typeof listListingsQuerySchema>;

// ---------- Listing ka status (Profile C se) ----------

export const updateListingStatusSchema = z.object({
  status: z.enum(['active', 'sold', 'rented']),
});
export type UpdateListingStatus = z.output<typeof updateListingStatusSchema>;

/** Listing pe "Call" ka jawab — number kabhi nahi aata, sirf kya ho raha hai */
export interface CallResponse {
  /** connecting = provider aapko call kar raha hai; dev = local, koi asli call nahi */
  status: 'connecting' | 'dev';
  message: string;
}

/** Ek user ek ghante mein itni hi calls (har call ka paisa lagta hai, spam bhi rukta hai) */
export const MAX_CALLS_PER_HOUR = 10;
