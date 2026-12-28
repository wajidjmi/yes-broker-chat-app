import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { startConversationSchema } from './chat';
import { closedStatusFor, createListingSchema } from './listing';
import { listListingsQuerySchema } from './listing-view';

describe('listListingsQuerySchema', () => {
  it('defaults lagata hai, query string ke numbers convert karta hai', () => {
    expect(listListingsQuerySchema.parse({ limit: '10', lat: '28.4', lng: '77.0' })).toEqual({
      limit: 10,
      lat: 28.4,
      lng: 77.0,
      radiusKm: 25,
      sort: 'newest',
    });
  });

  it('sirf lat (bina lng) reject', () => {
    expect(listListingsQuerySchema.safeParse({ lat: '28.4' }).success).toBe(false);
  });

  it('galat category reject', () => {
    expect(listListingsQuerySchema.safeParse({ category: 'castle' }).success).toBe(false);
  });
});

describe('listing photos', () => {
  const base = {
    offers: [{ listingType: 'sale', price: 24_000_000 }],
    propertyTypes: ['plot'],
    title: 'Plot 200 gaj in Sector 57',
    area: { value: 200, unit: 'gaj', kind: 'plot' },
    location: {
      lat: 28.42,
      lng: 77.07,
      address: 'Block C, Sector 57',
      locality: 'Sector 57',
      city: 'Gurugram',
      pincode: '122003',
    },
  } as const;

  it('photos na ho to khaali list', () => {
    expect(createListingSchema.parse(base).photos).toEqual([]);
  });

  it('sirf apne server ki /uploads photos chalti hain', () => {
    const r = createListingSchema.safeParse({
      ...base,
      photos: [
        { url: '/uploads/abc-123.jpg' },
        { url: '/uploads/3f2a.webp', width: 800, height: 600 },
      ],
    });
    expect(r.success).toBe(true);
  });

  it.each([
    'http://evil.com/a.jpg',
    'https://tracker.example.com/pixel.jpg',
    '/uploads/../../etc/passwd',
    '/uploads/a.svg',
    'javascript:alert(1)',
  ])('galat photo link reject: %s', (url) => {
    expect(createListingSchema.safeParse({ ...base, photos: [{ url }] }).success).toBe(false);
  });
});

describe('startConversationSchema', () => {
  it('phone ya listingId — ek chahiye', () => {
    expect(startConversationSchema.safeParse({ phone: '9876543210' }).success).toBe(true);
    expect(startConversationSchema.safeParse({ listingId: randomUUID() }).success).toBe(true);
    expect(startConversationSchema.safeParse({}).success).toBe(false);
  });
});

describe('search filters (query string)', () => {
  it('comma wali lists aur true/false parse hote hain', () => {
    expect(
      listListingsQuerySchema.parse({
        listingTypes: 'sale,resale',
        bhk: '2,3,5',
        postedBy: 'owner',
        readyToMove: 'true',
        minPrice: '10000000',
        maxPrice: '20000000',
        sort: 'price_asc',
      }),
    ).toMatchObject({
      listingTypes: ['sale', 'resale'],
      bhk: [2, 3, 5],
      postedBy: ['owner'],
      readyToMove: true,
      minPrice: 10_000_000,
      maxPrice: 20_000_000,
      sort: 'price_asc',
    });
  });

  it('sort default newest', () => {
    expect(listListingsQuerySchema.parse({}).sort).toBe('newest');
  });

  it('min > max reject', () => {
    expect(listListingsQuerySchema.safeParse({ minPrice: '5', maxPrice: '1' }).success).toBe(false);
    expect(
      listListingsQuerySchema.safeParse({ minAreaSqft: '2000', maxAreaSqft: '1000' }).success,
    ).toBe(false);
  });

  it('galat values reject', () => {
    expect(listListingsQuerySchema.safeParse({ bhk: '2,x' }).success).toBe(false);
    expect(listListingsQuerySchema.safeParse({ listingTypes: 'castle' }).success).toBe(false);
    expect(listListingsQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
  });
});

describe('closedStatusFor', () => {
  it('rent → rented, sale → sold', () => {
    expect(closedStatusFor('rent')).toBe('rented');
    expect(closedStatusFor('pg')).toBe('rented');
    expect(closedStatusFor('resale')).toBe('sold');
  });
});
