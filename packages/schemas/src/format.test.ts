import { describe, expect, it } from 'vitest';
import {
  compactPrice,
  floorLabel,
  formatIndianNumber,
  formatPrice,
  suggestListingTitle,
  postedAgo,
  timeAgo,
} from './format';
import { FEED_CATEGORIES } from './listing-view';
import { FEED_CATEGORY_LABELS, LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS } from './format';
import { LISTING_TYPES, PROPERTY_TYPES } from './enums';

describe('formatIndianNumber', () => {
  it.each([
    [999, '999'],
    [1000, '1,000'],
    [38000, '38,000'],
    [1234567, '12,34,567'],
    [18500000, '1,85,00,000'],
  ])('%d → %s', (n, out) => expect(formatIndianNumber(n)).toBe(out));
});

describe('formatPrice', () => {
  it.each([
    [18_500_000, 'sale', '₹1.85 Cr'],
    [20_000_000, 'resale', '₹2 Cr'],
    [5_500_000, 'sale', '₹55 L'],
    [5_250_000, 'sale', '₹52.5 L'],
    [95_000, 'sale', '₹95,000'],
    [38_000, 'rent', '₹38,000/month'],
    [12_000, 'pg', '₹12,000/month'],
  ] as const)('%d (%s) → %s', (price, type, out) => expect(formatPrice(price, type)).toBe(out));
});

describe('floorLabel', () => {
  it.each([
    [0, 12, 'Ground of 12'],
    [1, 4, '1st of 4'],
    [2, null, '2nd'],
    [3, 9, '3rd of 9'],
    [4, 12, '4th of 12'],
    [11, 20, '11th of 20'],
    [12, 20, '12th of 20'],
    [13, 20, '13th of 20'],
    [21, 30, '21st of 30'],
    [-1, 5, 'Basement of 5'],
  ] as const)('%d / %s → %s', (f, t, out) => expect(floorLabel(f, t)).toBe(out));

  it('floor na ho to null', () => expect(floorLabel(null, 10)).toBeNull());
});

describe('timeAgo', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  it.each([
    [20_000, 'now'],
    [5 * 60_000, '5m'],
    [2 * 3_600_000, '2h'],
    [26 * 3_600_000, 'Yesterday'],
    [3 * 86_400_000, '3d'],
  ])('%d ms pehle → %s', (ms, out) => expect(timeAgo(ago(ms), now)).toBe(out));

  it('hafte se purana → date', () => expect(timeAgo('2026-11-20T10:00:00Z', now)).toBe('20 Nov'));
});

describe('postedAgo', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  it.each([
    [20_000, 'Posted just now'],
    [9 * 60_000, 'Posted 9m ago'],
    [3 * 3_600_000, 'Posted 3h ago'],
    [26 * 3_600_000, 'Posted yesterday'],
    [4 * 86_400_000, 'Posted 4d ago'],
  ])('%d ms pehle → %s', (ms, out) => expect(postedAgo(ago(ms), now)).toBe(out));

  it('hafte se purana → date', () =>
    expect(postedAgo('2026-11-20T10:00:00Z', now)).toBe('Posted 20 Nov'));
});

describe('suggestListingTitle', () => {
  it('BHK wali property', () => {
    expect(suggestListingTitle({ propertyType: 'flat', bhk: 3, locality: 'Sector 45' })).toBe(
      '3 BHK Flat in Sector 45',
    );
    expect(suggestListingTitle({ propertyType: 'flat', bhk: 0 })).toBe('1 RK Flat');
  });
  it('plot — area ke saath', () => {
    expect(
      suggestListingTitle({
        propertyType: 'plot',
        areaValue: 200,
        areaUnit: 'gaj',
        locality: 'Sector 57',
      }),
    ).toBe('Plot 200 gaj in Sector 57');
  });
});

describe('labels', () => {
  it('har enum value ka label hai (naya option add ho to label bhi chahiye)', () => {
    for (const t of LISTING_TYPES) expect(LISTING_TYPE_LABELS[t]).toBeTruthy();
    for (const t of PROPERTY_TYPES) expect(PROPERTY_TYPE_LABELS[t]).toBeTruthy();
    for (const c of FEED_CATEGORIES) expect(FEED_CATEGORY_LABELS[c]).toBeTruthy();
  });
});

describe('compactPrice (map pin)', () => {
  it('sale wahi jaisa formatPrice, rent chhota', () => {
    expect(compactPrice(19_500_000, 'sale')).toBe('₹1.95 Cr');
    expect(compactPrice(45_000, 'rent')).toBe('₹45k/mo');
    expect(compactPrice(14_500, 'pg')).toBe('₹14.5k/mo');
    expect(compactPrice(240_000, 'lease')).toBe('₹2.4 L/mo');
    expect(compactPrice(900, 'rent')).toBe('₹900/mo');
  });
});
