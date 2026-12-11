import { listingDetail as detail } from '@/test/fixtures';
import { detailRows, mapsUrl } from './listing-details';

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
