import { z } from 'zod';
import {
  LAND_TYPES,
  RESIDENTIAL_UNIT_TYPES,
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

/** Feed / search list mein ek card */
export interface ListingCard {
  id: string;
  status: ListingStatus;
  listingType: ListingType;
  propertyType: PropertyType;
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
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(LISTINGS_PAGE_MAX).default(20),
  })
  .refine((q) => (q.lat === undefined) === (q.lng === undefined), {
    message: 'lat and lng are both required',
    path: ['lat'],
  });
export type ListListingsQuery = z.output<typeof listListingsQuerySchema>;
