// Har enum yahan sirf ek baar define hota hai. DB (pgEnum), API validation aur
// app ke dropdowns sab inhi arrays se bante hain — naya option add karna ho to yahin karo.

export const USER_ROLES = ['owner', 'broker', 'builder', 'buyer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LISTING_TYPES = ['sale', 'resale', 'rent', 'lease', 'pg'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

/** In listing types mein `price` = monthly rent */
export const RENTAL_LISTING_TYPES = [
  'rent',
  'lease',
  'pg',
] as const satisfies readonly ListingType[];

export const PROPERTY_TYPES = [
  'flat',
  'builder_floor',
  'independent_house',
  'villa',
  'plot',
  'shop',
  'office',
  'warehouse',
  'agricultural_land',
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

/** Inke liye BHK batana zaroori hai */
export const RESIDENTIAL_UNIT_TYPES = [
  'flat',
  'builder_floor',
  'independent_house',
  'villa',
] as const satisfies readonly PropertyType[];

/** Khaali zameen — BHK / floor nahi hota */
export const LAND_TYPES = ['plot', 'agricultural_land'] as const satisfies readonly PropertyType[];

export const AREA_UNITS = ['sqft', 'sqm', 'sqyd', 'gaj', 'acre'] as const;
export type AreaUnit = (typeof AREA_UNITS)[number];

export const AREA_KINDS = ['carpet', 'built_up', 'super_built_up', 'plot'] as const;
export type AreaKind = (typeof AREA_KINDS)[number];

export const FACINGS = [
  'north',
  'south',
  'east',
  'west',
  'north_east',
  'north_west',
  'south_east',
  'south_west',
] as const;
export type Facing = (typeof FACINGS)[number];

export const FURNISHINGS = ['unfurnished', 'semi_furnished', 'fully_furnished'] as const;
export type Furnishing = (typeof FURNISHINGS)[number];

export const POSSESSION_STATUSES = ['ready_to_move', 'under_construction'] as const;
export type PossessionStatus = (typeof POSSESSION_STATUSES)[number];

export const OWNERSHIP_TYPES = [
  'freehold',
  'leasehold',
  'cooperative_society',
  'power_of_attorney',
] as const;
export type OwnershipType = (typeof OWNERSHIP_TYPES)[number];

export const TENANT_PREFERENCES = [
  'family',
  'bachelor_male',
  'bachelor_female',
  'company',
] as const;
export type TenantPreference = (typeof TENANT_PREFERENCES)[number];

export const LISTING_STATUSES = [
  'draft',
  'active',
  'sold',
  'rented',
  'expired',
  'removed',
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const MEDIA_KINDS = ['photo', 'video', 'floor_plan'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

export const CONVERSATION_KINDS = ['direct'] as const;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];

export const MESSAGE_TYPES = ['text', 'image', 'listing_card', 'location'] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

/** "Report" — listing ke liye aur chat (user) ke liye alag list app mein dikhti hai */
export const REPORT_REASONS = [
  'fake',
  'not_available',
  'wrong_details',
  'duplicate',
  'spam',
  'abusive',
  'impersonation',
  'fraud',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_TARGETS = ['listing', 'user'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

/** open = abhi dekha nahi; resolved = action liya; dismissed = galat report */
export const REPORT_STATUSES = ['open', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
