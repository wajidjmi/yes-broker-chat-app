import {
  bigint,
  boolean,
  date,
  doublePrecision,
  geometry,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import {
  areaKind,
  areaUnit,
  facing,
  furnishing,
  listingStatus,
  listingType,
  mediaKind,
  ownershipType,
  possessionStatus,
  propertyType,
  tenantPreference,
} from './enums';
import { users } from './users';

const rupees = (name: string) => bigint(name, { mode: 'number' });

export const listings = pgTable(
  'listings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    postedBy: uuid('posted_by')
      .notNull()
      .references(() => users.id),
    status: listingStatus('status').notNull().default('active'),

    /** Ek ya zyada (Shop + Office). Kaunse listing type + price: `listing_offers` */
    propertyTypes: propertyType('property_types').array().notNull(),
    title: text('title').notNull(),
    description: text('description'),

    bhk: smallint('bhk'),
    areaValue: doublePrecision('area_value').notNull(),
    areaUnit: areaUnit('area_unit').notNull(),
    areaKind: areaKind('area_kind').notNull(),
    /** Filter/sort ke liye normalized area */
    areaSqft: doublePrecision('area_sqft').notNull(),
    plotLengthFt: doublePrecision('plot_length_ft'),
    plotWidthFt: doublePrecision('plot_width_ft'),

    floor: smallint('floor'),
    totalFloors: smallint('total_floors'),
    hasLift: boolean('has_lift'),
    roadWidthFt: doublePrecision('road_width_ft'),
    isCornerPlot: boolean('is_corner_plot').notNull().default(false),
    facing: facing('facing'),

    isNegotiable: boolean('is_negotiable').notNull().default(false),
    maintenanceMonthly: rupees('maintenance_monthly'),

    furnishing: furnishing('furnishing'),
    possession: possessionStatus('possession'),
    possessionDate: date('possession_date'),
    ownership: ownershipType('ownership'),
    propertyAgeYears: smallint('property_age_years'),
    reraNumber: text('rera_number'),
    parkingCount: smallint('parking_count'),

    availableFrom: date('available_from'),
    preferredTenants: tenantPreference('preferred_tenants').array(),
    petsAllowed: boolean('pets_allowed'),

    /** PostGIS point (x = lng, y = lat), SRID 4326 — "near me" search ke liye */
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }).notNull(),
    address: text('address').notNull(),
    locality: text('locality').notNull(),
    city: text('city').notNull(),
    pincode: text('pincode').notNull(),
    landmark: text('landmark'),

    viewsCount: integer('views_count').notNull().default(0),
    leadsCount: integer('leads_count').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('listings_location_gist').using('gist', t.location),
    index('listings_search_idx').on(t.status, t.city),
    index('listings_property_types_gin').using('gin', t.propertyTypes),
    index('listings_city_locality_idx').on(t.city, t.locality),
    index('listings_posted_by_idx').on(t.postedBy),
    index('listings_created_at_idx').on(t.createdAt),
  ],
);

export const listingMedia = pgTable(
  'listing_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    kind: mediaKind('kind').notNull(),
    url: text('url').notNull(),
    width: integer('width'),
    height: integer('height'),
    sortOrder: smallint('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [index('listing_media_listing_idx').on(t.listingId, t.sortOrder)],
);

export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type ListingMedia = typeof listingMedia.$inferSelect;

/** Listing kis tarah di ja rahi hai + uski price. Sale + Rent dono = 2 rows. `sort_order` 0 = main offer */
export const listingOffers = pgTable(
  'listing_offers',
  {
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    listingType: listingType('listing_type').notNull(),
    /** Sale: total; rent / lease / PG: har mahine */
    price: rupees('price').notNull(),
    pricePerSqft: integer('price_per_sqft').notNull(),
    securityDeposit: rupees('security_deposit'),
    sortOrder: smallint('sort_order').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.listingId, t.listingType] }),
    index('listing_offers_type_price_idx').on(t.listingType, t.price),
  ],
);
export type ListingOfferRow = typeof listingOffers.$inferSelect;
