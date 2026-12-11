import { describe, expect, it } from 'vitest';
import {
  closedStatusesFor,
  createListingRequestSchema,
  createListingSchema,
  type CreateListingInput,
} from './listing';

const validFlat = (overrides: Partial<CreateListingInput> = {}): CreateListingInput => ({
  offers: [{ listingType: 'sale', price: 18_500_000 }],
  propertyTypes: ['flat'],
  title: '3BHK flat in Sector 45 Gurgaon',
  bhk: 3,
  area: { value: 1650, unit: 'sqft', kind: 'super_built_up' },
  floor: 4,
  totalFloors: 12,
  location: {
    lat: 28.4421,
    lng: 77.0636,
    address: 'Tower B, Some Society, Sector 45',
    locality: 'Sector 45',
    city: 'Gurugram',
    pincode: '122003',
  },
  ...overrides,
});

const errorPaths = (input: CreateListingInput) => {
  const result = createListingSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
};

describe('createListingSchema', () => {
  it('valid flat accept karta hai aur defaults lagata hai', () => {
    const parsed = createListingSchema.parse(validFlat());
    expect(parsed.isNegotiable).toBe(false);
    expect(parsed.isCornerPlot).toBe(false);
  });

  it('flat ke liye BHK zaroori hai', () => {
    expect(errorPaths(validFlat({ bhk: undefined }))).toContain('bhk');
  });

  it('1RK ko bhk = 0 se accept karta hai', () => {
    expect(errorPaths(validFlat({ bhk: 0 }))).toEqual([]);
  });

  it('plot mein BHK ya floor nahi ho sakta', () => {
    const paths = errorPaths(
      validFlat({ propertyTypes: ['plot'], area: { value: 200, unit: 'gaj', kind: 'plot' } }),
    );
    expect(paths).toEqual(expect.arrayContaining(['bhk', 'floor']));
  });

  it('valid plot (corner, road width ke saath) accept karta hai', () => {
    const plot = validFlat({
      propertyTypes: ['plot'],
      bhk: undefined,
      floor: undefined,
      totalFloors: undefined,
      area: { value: 200, unit: 'gaj', kind: 'plot' },
      plotDimensions: { lengthFt: 60, widthFt: 30 },
      roadWidthFt: 40,
      isCornerPlot: true,
      facing: 'east',
    });
    expect(errorPaths(plot)).toEqual([]);
  });

  it('floor, total floors se zyada nahi ho sakta', () => {
    expect(errorPaths(validFlat({ floor: 13, totalFloors: 12 }))).toContain('floor');
  });

  it('sale listing mein deposit aur tenant preference reject karta hai', () => {
    const paths = errorPaths(
      validFlat({
        offers: [{ listingType: 'sale', price: 18_500_000, securityDeposit: 50_000 }],
        preferredTenants: ['family'],
      }),
    );
    expect(paths).toEqual(expect.arrayContaining(['offers.0.securityDeposit', 'preferredTenants']));
  });

  it('rent listing mein deposit aur tenant preference allowed hai', () => {
    const rent = validFlat({
      offers: [{ listingType: 'rent', price: 45_000, securityDeposit: 90_000 }],
      preferredTenants: ['family', 'company'],
      availableFrom: '2027-01-01',
    });
    expect(errorPaths(rent)).toEqual([]);
  });

  it('under construction ke liye possession date zaroori hai', () => {
    expect(errorPaths(validFlat({ possession: 'under_construction' }))).toContain('possessionDate');
    expect(
      errorPaths(validFlat({ possession: 'under_construction', possessionDate: '2028-06-30' })),
    ).toEqual([]);
  });

  it('India ke bahar ki location (ulta lat/lng) reject karta hai', () => {
    const swapped = validFlat();
    swapped.location = { ...swapped.location, lat: 77.0636, lng: 28.4421 };
    expect(createListingSchema.safeParse(swapped).success).toBe(false);
  });

  it('galat pincode reject karta hai', () => {
    const bad = validFlat();
    bad.location = { ...bad.location, pincode: '012345' };
    expect(createListingSchema.safeParse(bad).success).toBe(false);
  });

  it('price 0 ya decimal reject karta hai', () => {
    expect(errorPaths(validFlat({ offers: [{ listingType: 'sale', price: 0 }] }))).toContain(
      'offers.0.price',
    );
    expect(errorPaths(validFlat({ offers: [{ listingType: 'sale', price: 100.5 }] }))).toContain(
      'offers.0.price',
    );
  });
});

describe('multi-select: kai listing types (har ek ki price) + kai property types', () => {
  it('Sale + Rent ek saath, rent pe deposit; Shop + Office ek saath', () => {
    expect(
      errorPaths(
        validFlat({
          offers: [
            { listingType: 'sale', price: 18_500_000 },
            { listingType: 'rent', price: 45_000, securityDeposit: 90_000 },
          ],
          preferredTenants: ['family'],
        }),
      ),
    ).toEqual([]);
    expect(errorPaths(validFlat({ propertyTypes: ['shop', 'office'], bhk: undefined }))).toEqual(
      [],
    );
  });

  it('Flat + Shop mein BHK zaroori (koi bhi residential ho)', () => {
    expect(errorPaths(validFlat({ propertyTypes: ['shop', 'flat'], bhk: undefined }))).toContain(
      'bhk',
    );
  });

  it('koi type nahi, ek type do baar, Sale + Resale, Plot + Flat — sab reject', () => {
    expect(errorPaths(validFlat({ offers: [] }))).toContain('offers');
    expect(errorPaths(validFlat({ propertyTypes: [] }))).toContain('propertyTypes');
    expect(
      errorPaths(
        validFlat({
          offers: [
            { listingType: 'rent', price: 1 },
            { listingType: 'rent', price: 2 },
          ],
        }),
      ),
    ).toContain('offers');
    expect(
      errorPaths(
        validFlat({
          offers: [
            { listingType: 'sale', price: 1 },
            { listingType: 'resale', price: 2 },
          ],
        }),
      ),
    ).toContain('offers');
    expect(errorPaths(validFlat({ propertyTypes: ['plot', 'flat'] }))).toContain('propertyTypes');
  });

  it('purana app ka format (listingType + price + propertyType) bhi chalta hai', () => {
    const rest: Partial<CreateListingInput> = validFlat();
    delete rest.offers;
    delete rest.propertyTypes;
    const parsed = createListingRequestSchema.parse({
      ...rest,
      listingType: 'rent',
      price: 45_000,
      securityDeposit: 90_000,
      propertyType: 'flat',
    });
    expect(parsed.offers).toEqual([
      { listingType: 'rent', price: 45_000, securityDeposit: 90_000 },
    ]);
    expect(parsed.propertyTypes).toEqual(['flat']);
  });

  it('closedStatusesFor: sale → sold, rent → rented, dono → dono', () => {
    expect(closedStatusesFor(['sale'])).toEqual(['sold']);
    expect(closedStatusesFor(['pg', 'lease'])).toEqual(['rented']);
    expect(closedStatusesFor(['resale', 'rent'])).toEqual(['sold', 'rented']);
  });
});
