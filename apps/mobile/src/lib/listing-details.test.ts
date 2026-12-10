import type { ListingDetail } from '@yes-broker/schemas';
import { detailRows, mapsUrl } from './listing-details';

const detail = (o: Partial<ListingDetail> = {}): ListingDetail => ({
  id: 'l1',
  status: 'active',
  listingType: 'sale',
  propertyType: 'flat',
  title: '3 BHK Flat',
  bhk: 3,
  areaValue: 1650,
  areaUnit: 'sqft',
  areaKind: 'super_built_up',
  areaSqft: 1650,
  floor: 4,
  totalFloors: 12,
  price: 18_500_000,
  pricePerSqft: 11212,
  isNegotiable: true,
  locality: 'Sector 49',
  city: 'Gurugram',
  location: { lat: 28.44, lng: 77.06 },
  coverPhoto: null,
  photoCount: 0,
  postedBy: { id: 'u1', name: 'Ramesh', role: 'broker' },
  createdAt: '2026-12-10T10:00:00Z',
  distanceKm: null,
  description: null,
  plotDimensions: null,
  hasLift: true,
  roadWidthFt: 40,
  isCornerPlot: false,
  facing: 'east',
  maintenanceMonthly: 4500,
  securityDeposit: null,
  furnishing: 'semi_furnished',
  possession: null,
  possessionDate: null,
  ownership: null,
  propertyAgeYears: null,
  reraNumber: null,
  parkingCount: null,
  availableFrom: null,
  preferredTenants: null,
  petsAllowed: null,
  address: 'Tower B',
  pincode: '122018',
  landmark: null,
  photos: [],
  ...o,
});

describe('detailRows', () => {
  it('flat: sirf bhare hue fields, English labels', () => {
    expect(detailRows(detail())).toEqual([
      { label: 'Type', value: 'Flat · Sale' },
      { label: 'Rooms', value: '3 BHK' },
      { label: 'Area', value: '1,650 sqft (super) · ₹11,212/sqft' },
      { label: 'Floor', value: '4th of 12 · Lift' },
      { label: 'Facing', value: 'East' },
      { label: 'Road', value: '40 ft' },
      { label: 'Furnishing', value: 'Semi-furnished' },
      { label: 'Maintenance', value: '₹4,500/month' },
      { label: 'Negotiable', value: 'Yes' },
    ]);
  });

  it('plot: size, corner, no floor', () => {
    const rows = detailRows(
      detail({
        propertyType: 'plot',
        bhk: null,
        floor: null,
        totalFloors: null,
        areaValue: 200,
        areaUnit: 'gaj',
        areaKind: 'plot',
        plotDimensions: { lengthFt: 60, widthFt: 30 },
        isCornerPlot: true,
        furnishing: null,
        maintenanceMonthly: null,
      }),
    );
    expect(rows).toEqual(
      expect.arrayContaining([
        { label: 'Area', value: '200 gaj · ₹11,212/sqft' },
        { label: 'Plot size', value: '60 × 30 ft' },
        { label: 'Road', value: '40 ft · Corner plot' },
      ]),
    );
    expect(rows.find((r) => r.label === 'Floor')).toBeUndefined();
  });

  it('rent: no ₹/sqft, deposit + tenants', () => {
    const rows = detailRows(
      detail({
        listingType: 'rent',
        securityDeposit: 90000,
        preferredTenants: ['family', 'company'],
      }),
    );
    expect(rows.find((r) => r.label === 'Area')!.value).toBe('1,650 sqft (super)');
    expect(rows).toEqual(
      expect.arrayContaining([
        { label: 'Deposit', value: '₹90,000' },
        { label: 'Preferred tenants', value: 'Family, Company' },
      ]),
    );
  });

  it('maps link', () => {
    expect(mapsUrl(detail())).toBe('https://www.google.com/maps/search/?api=1&query=28.44,77.06');
  });
});
