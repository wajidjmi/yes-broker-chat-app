import {
  formatPrice,
  LISTING_SORT_LABELS,
  PROPERTY_TYPE_LABELS,
  USER_ROLE_LABELS,
  type ListingSort,
  type ListingType,
  type PropertyType,
  type UserRole,
} from '@yes-broker/schemas';
import { parseNumber } from './post-draft';
import type { FeedFilters } from './use-listings-feed';

// Search A ke filters: UI ka state → API query, aur upar dikhne wale "active" chips.

export const SEARCH_FOR = ['any', 'buy', 'rent', 'pg'] as const;
export type SearchFor = (typeof SEARCH_FOR)[number];

export const SEARCH_FOR_LABELS: Record<SearchFor, string> = {
  any: 'Any',
  buy: 'Buy',
  rent: 'Rent',
  pg: 'PG',
};

const FOR_LISTING_TYPES: Record<Exclude<SearchFor, 'any'>, ListingType[]> = {
  buy: ['sale', 'resale'],
  rent: ['rent', 'lease'],
  pg: ['pg'],
};

/** Search mein "posted by" sirf ye teen (buyer listing post nahi karta) */
export const POSTER_ROLES: UserRole[] = ['owner', 'broker', 'builder'];

export interface SearchFilters {
  for: SearchFor;
  propertyTypes: PropertyType[];
  /** 5 = 5+ */
  bhk: number[];
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  postedBy: UserRole[];
  readyToMove: boolean;
  sort: ListingSort;
}

export const emptyFilters = (): SearchFilters => ({
  for: 'any',
  propertyTypes: [],
  bhk: [],
  minPrice: '',
  maxPrice: '',
  minArea: '',
  maxArea: '',
  postedBy: [],
  readyToMove: false,
  sort: 'newest',
});

const num = (text: string) => {
  const n = parseNumber(text);
  return n !== undefined && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** UI filters + search text → API query (khaali cheezein nahi bhejte) */
export function toFeedQuery(f: SearchFilters, q: string): FeedFilters {
  return {
    ...(q.trim() && { q: q.trim() }),
    ...(f.for !== 'any' && { listingTypes: FOR_LISTING_TYPES[f.for] }),
    ...(f.propertyTypes.length && { propertyTypes: f.propertyTypes }),
    ...(f.bhk.length && { bhk: f.bhk }),
    ...(num(f.minPrice) !== undefined && { minPrice: Math.round(num(f.minPrice)!) }),
    ...(num(f.maxPrice) && { maxPrice: Math.round(num(f.maxPrice)!) }),
    ...(num(f.minArea) !== undefined && { minAreaSqft: num(f.minArea) }),
    ...(num(f.maxArea) && { maxAreaSqft: num(f.maxArea) }),
    ...(f.postedBy.length && { postedBy: f.postedBy }),
    ...(f.readyToMove && { readyToMove: true }),
    sort: f.sort,
  };
}

export interface ActiveChip {
  key: string;
  label: string;
  /** Is chip ka filter hata do */
  clear: (f: SearchFilters) => SearchFilters;
}

const bhkText = (b: number) => (b === 0 ? '1 RK' : b === 5 ? '5+ BHK' : `${b} BHK`);
const priceText = (n: number) => formatPrice(n, 'sale');

/** Upar ki line: "Buy ✕", "3 BHK ✕", "₹1 Cr – ₹2 Cr ✕" … (sort alag dikhta hai) */
export function activeChips(f: SearchFilters): ActiveChip[] {
  const chips: ActiveChip[] = [];
  if (f.for !== 'any')
    chips.push({
      key: 'for',
      label: SEARCH_FOR_LABELS[f.for],
      clear: (x) => ({ ...x, for: 'any' }),
    });
  for (const t of f.propertyTypes) {
    chips.push({
      key: `type-${t}`,
      label: PROPERTY_TYPE_LABELS[t],
      clear: (x) => ({ ...x, propertyTypes: x.propertyTypes.filter((p) => p !== t) }),
    });
  }
  for (const b of [...f.bhk].sort()) {
    chips.push({
      key: `bhk-${b}`,
      label: bhkText(b),
      clear: (x) => ({ ...x, bhk: x.bhk.filter((v) => v !== b) }),
    });
  }
  const min = num(f.minPrice);
  const max = num(f.maxPrice);
  if (min !== undefined || max) {
    const label =
      min !== undefined && max
        ? `${priceText(min)} – ${priceText(max)}`
        : max
          ? `Under ${priceText(max)}`
          : `Over ${priceText(min!)}`;
    chips.push({ key: 'price', label, clear: (x) => ({ ...x, minPrice: '', maxPrice: '' }) });
  }
  const minA = num(f.minArea);
  const maxA = num(f.maxArea);
  if (minA !== undefined || maxA) {
    const label =
      minA !== undefined && maxA
        ? `${minA}–${maxA} sqft`
        : maxA
          ? `Under ${maxA} sqft`
          : `Over ${minA} sqft`;
    chips.push({ key: 'area', label, clear: (x) => ({ ...x, minArea: '', maxArea: '' }) });
  }
  for (const r of f.postedBy) {
    chips.push({
      key: `role-${r}`,
      label: USER_ROLE_LABELS[r],
      clear: (x) => ({ ...x, postedBy: x.postedBy.filter((v) => v !== r) }),
    });
  }
  if (f.readyToMove)
    chips.push({
      key: 'ready',
      label: 'Ready to move',
      clear: (x) => ({ ...x, readyToMove: false }),
    });
  return chips;
}

export const sortLabel = (sort: ListingSort) => LISTING_SORT_LABELS[sort];
