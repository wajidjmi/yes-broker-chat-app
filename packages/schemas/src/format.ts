import {
  RENTAL_LISTING_TYPES,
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
import type { FeedCategory, ListingSort } from './listing-view';

// Screen pe dikhne wale labels aur formatting — app aur website dono same text dikhayein.

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sale: 'Sale',
  resale: 'Resale',
  rent: 'Rent',
  lease: 'Lease',
  pg: 'PG',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  flat: 'Flat',
  builder_floor: 'Builder Floor',
  independent_house: 'House',
  villa: 'Villa',
  plot: 'Plot',
  shop: 'Shop',
  office: 'Office',
  warehouse: 'Warehouse',
  agricultural_land: 'Agri Land',
};

export const AREA_UNIT_LABELS: Record<AreaUnit, string> = {
  sqft: 'sqft',
  sqm: 'sq m',
  sqyd: 'sq yd',
  gaj: 'gaj',
  acre: 'acre',
};

export const AREA_KIND_LABELS: Record<AreaKind, string> = {
  carpet: 'Carpet',
  built_up: 'Built-up',
  super_built_up: 'Super',
  plot: 'Plot',
};

export const FACING_LABELS: Record<Facing, string> = {
  north: 'North',
  south: 'South',
  east: 'East',
  west: 'West',
  north_east: 'North-East',
  north_west: 'North-West',
  south_east: 'South-East',
  south_west: 'South-West',
};

export const FURNISHING_LABELS: Record<Furnishing, string> = {
  unfurnished: 'Unfurnished',
  semi_furnished: 'Semi-furnished',
  fully_furnished: 'Fully furnished',
};

export const POSSESSION_LABELS: Record<PossessionStatus, string> = {
  ready_to_move: 'Ready to move',
  under_construction: 'Under construction',
};

export const OWNERSHIP_LABELS: Record<OwnershipType, string> = {
  freehold: 'Freehold',
  leasehold: 'Leasehold',
  cooperative_society: 'Co-operative society',
  power_of_attorney: 'Power of attorney',
};

export const TENANT_PREFERENCE_LABELS: Record<TenantPreference, string> = {
  family: 'Family',
  bachelor_male: 'Bachelor (male)',
  bachelor_female: 'Bachelor (female)',
  company: 'Company',
};

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  active: 'Live',
  sold: 'Sold',
  rented: 'Rented',
  expired: 'Expired',
  removed: 'Removed',
};

export const LISTING_SORT_LABELS: Record<ListingSort, string> = {
  newest: 'Newest',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  broker: 'Broker',
  builder: 'Builder',
  buyer: 'Buyer',
};

export const FEED_CATEGORY_LABELS: Record<FeedCategory, string> = {
  buy: 'Buy',
  rent: 'Rent',
  plot: 'Plot',
  commercial: 'Shop',
  pg: 'PG',
};

/** 1234567 → "12,34,567" (Indian grouping, kisi Intl pe depend nahi) */
export function formatIndianNumber(n: number): string {
  const [int, dec] = Math.abs(Math.round(n * 100) / 100)
    .toString()
    .split('.');
  const last3 = int!.slice(-3);
  const rest = int!.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${rest},${last3}` : last3;
  return `${n < 0 ? '-' : ''}${grouped}${dec ? `.${dec}` : ''}`;
}

const trimZeros = (n: number) => n.toFixed(2).replace(/\.?0+$/, '');

/** Sale: "₹1.85 Cr" / "₹55 L". Rent: "₹38,000/month". */
export function formatPrice(price: number, listingType: ListingType): string {
  if ((RENTAL_LISTING_TYPES as readonly string[]).includes(listingType)) {
    return `₹${formatIndianNumber(price)}/month`;
  }
  if (price >= 1e7) return `₹${trimZeros(price / 1e7)} Cr`;
  if (price >= 1e5) return `₹${trimZeros(price / 1e5)} L`;
  return `₹${formatIndianNumber(price)}`;
}

/** Map ke pin pe chhota label: "₹1.95 Cr", "₹85 L", rent "₹45k/mo", "₹2.4 L/mo" */
export function compactPrice(price: number, listingType: ListingType): string {
  if (!(RENTAL_LISTING_TYPES as readonly string[]).includes(listingType))
    return formatPrice(price, listingType);
  if (price >= 1e5) return `₹${trimZeros(Math.round(price / 1e4) / 10)} L/mo`;
  if (price >= 1e3) return `₹${trimZeros(Math.round(price / 100) / 10)}k/mo`;
  return `₹${price}/mo`;
}

/** "1 RK" / "3 BHK" */
export const bhkLabel = (bhk: number) => (bhk === 0 ? '1 RK' : `${bhk} BHK`);

const ordinal = (n: number) => {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
};

/** Floor: "Ground", "4th of 12", "Basement" */
export function floorLabel(floor: number | null, totalFloors: number | null): string | null {
  if (floor === null) return null;
  const name = floor === 0 ? 'Ground' : floor < 0 ? 'Basement' : ordinal(floor);
  return totalFloors ? `${name} of ${totalFloors}` : name;
}

/** "abhi", "5m", "2h", "Kal", "3 din", phir date */
export function timeAgo(iso: string, now = new Date()): string {
  const mins = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  const d = new Date(iso);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

/** Card pe "SALE · RENT" — saare offers, dikhne wala pehle */
export function offerTypesLabel(l: {
  listingType: ListingType;
  offers: { listingType: ListingType }[];
}) {
  const types = [
    l.listingType,
    ...l.offers.map((o) => o.listingType).filter((t) => t !== l.listingType),
  ];
  return types.map((t) => LISTING_TYPE_LABELS[t]).join(' · ');
}

/** Baaki offers ek line mein: "Also for Rent: ₹45,000/month" (ek hi offer ho to null) */
export function otherOffersLabel(l: {
  listingType: ListingType;
  offers: { listingType: ListingType; price: number }[];
}): string | null {
  const others = l.offers.filter((o) => o.listingType !== l.listingType);
  if (!others.length) return null;
  return `Also for ${others.map((o) => `${LISTING_TYPE_LABELS[o.listingType]}: ${formatPrice(o.price, o.listingType)}`).join(' · ')}`;
}

/** Listing kab post hui: "Posted 9m ago", "Posted yesterday", "Posted 20 Nov" (timeAgo ka lamba roop) */
export function postedAgo(iso: string, now = new Date()): string {
  const short = timeAgo(iso, now);
  if (short === 'now') return 'Posted just now';
  if (short === 'Yesterday') return 'Posted yesterday';
  if (/^\d+[mhd]$/.test(short)) return `Posted ${short} ago`;
  return `Posted ${short}`;
}

/** Post karte waqt title ka sujhav: "3 BHK Flat in Sector 45" / "Plot 200 gaj in Sector 57" */
export function suggestListingTitle(input: {
  propertyType: PropertyType;
  bhk?: number | null;
  areaValue?: number | null;
  areaUnit?: AreaUnit | null;
  locality?: string | null;
}): string {
  const where = input.locality?.trim() ? ` in ${input.locality.trim()}` : '';
  const type = PROPERTY_TYPE_LABELS[input.propertyType];
  if (input.bhk !== undefined && input.bhk !== null)
    return `${bhkLabel(input.bhk)} ${type}${where}`;
  if (input.areaValue && input.areaUnit) {
    return `${type} ${input.areaValue} ${AREA_UNIT_LABELS[input.areaUnit]}${where}`;
  }
  return `${type}${where}`;
}
