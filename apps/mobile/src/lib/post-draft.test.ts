import { createListingSchema } from '@yes-broker/schemas';
import { listingDetail } from '@/test/fixtures';
import {
  draftToInput,
  emptyDraft,
  listingToDraft,
  makeCover,
  parseNumber,
  stepErrors,
  suggestedTitle,
  type PostDraft,
} from './post-draft';

const flatDraft = (overrides: Partial<PostDraft> = {}): PostDraft => ({
  ...emptyDraft(),
  listingType: 'sale',
  propertyType: 'flat',
  bhk: 3,
  areaValue: '1650',
  floor: '4',
  totalFloors: '12',
  price: '1,85,00,000',
  lat: 28.4595,
  lng: 77.0266,
  address: 'Tower B, Orchid Petals',
  locality: 'Sector 49',
  city: 'Gurugram',
  pincode: '122018',
  photos: [{ key: 'p1', image: { uri: 'file://a.jpg', width: 800, height: 600 } }],
  ...overrides,
});

describe('parseNumber', () => {
  it.each([
    ['1,85,00,000', 18500000],
    [' 40 ', 40],
    ['₹ 38,000', 38000],
    ['', undefined],
    ['abc', NaN],
  ])('"%s" → %s', (input, out) => expect(parseNumber(input)).toEqual(out));
});

describe('draftToInput', () => {
  it('poora flat draft server ke schema se pass hota hai', () => {
    const input = draftToInput(flatDraft(), [{ url: '/uploads/a.jpg' }]);
    const parsed = createListingSchema.parse(input);
    expect(parsed).toMatchObject({
      price: 18500000,
      bhk: 3,
      floor: 4,
      title: '3 BHK Flat in Sector 49',
      area: { value: 1650, unit: 'sqft', kind: 'super_built_up' },
      photos: [{ url: '/uploads/a.jpg' }],
    });
  });

  it('plot pe BHK / floor / furnishing nahi jaate, area kind "plot"', () => {
    const input = draftToInput(
      flatDraft({
        propertyType: 'plot',
        areaValue: '200',
        areaUnit: 'gaj',
        furnishing: 'semi_furnished',
        plotLengthFt: '60',
        plotWidthFt: '30',
        isCornerPlot: true,
      }),
    );
    expect(input).toMatchObject({
      bhk: undefined,
      floor: undefined,
      furnishing: undefined,
      isCornerPlot: true,
      area: { kind: 'plot' },
      plotDimensions: { lengthFt: 60, widthFt: 30 },
    });
    expect(createListingSchema.safeParse(input).success).toBe(true);
  });

  it('sale pe deposit nahi jaata (rent pe jaata hai)', () => {
    expect(draftToInput(flatDraft({ securityDeposit: '90000' })).securityDeposit).toBeUndefined();
    expect(
      draftToInput(flatDraft({ listingType: 'rent', price: '38000', securityDeposit: '90000' }))
        .securityDeposit,
    ).toBe(90000);
  });

  it('apna title diya ho to wahi', () => {
    expect(draftToInput(flatDraft({ title: '  Corner flat, park facing  ' })).title).toBe(
      'Corner flat, park facing',
    );
  });
});

describe('stepErrors', () => {
  it('poora draft — kisi step mein error nahi', () => {
    for (const step of ['type', 'details', 'price', 'location', 'photos'] as const) {
      expect(stepErrors(flatDraft(), step)).toEqual({});
    }
  });

  it('type step: kuch na chuna ho to dono errors', () => {
    expect(Object.keys(stepErrors(emptyDraft(), 'type')).sort()).toEqual([
      'listingType',
      'propertyType',
    ]);
  });

  it('details step: area missing — Hinglish message', () => {
    expect(stepErrors(flatDraft({ areaValue: '' }), 'details')['area.value']).toBe(
      'Enter the area',
    );
  });

  it('details step: flat pe BHK zaroori', () => {
    expect(stepErrors(flatDraft({ bhk: null }), 'details').bhk).toBe(
      'BHK is required for this property type',
    );
  });

  it('details step: floor > total floors', () => {
    expect(stepErrors(flatDraft({ floor: '14', totalFloors: '12' }), 'details').floor).toMatch(
      /total floors/,
    );
  });

  it('dusre step ke errors is step mein nahi dikhte', () => {
    const draft = flatDraft({ price: '', lat: null, lng: null });
    expect(stepErrors(draft, 'details')).toEqual({});
    expect(stepErrors(draft, 'price').price).toBe('Enter the price (numbers only, e.g. 18500000)');
    expect(stepErrors(draft, 'location')['location.lat']).toMatch(/Use my location/);
  });

  it('location step: galat pincode', () => {
    expect(stepErrors(flatDraft({ pincode: '0123' }), 'location')['location.pincode']).toBe(
      'Pincode must be 6 digits',
    );
  });

  it('photos step: bina photo error', () => {
    expect(stepErrors(flatDraft({ photos: [] }), 'photos').photos).toMatch(/Add at least 1 photo/);
  });
});

describe('suggestedTitle', () => {
  it('draft se title', () => {
    expect(suggestedTitle(flatDraft())).toBe('3 BHK Flat in Sector 49');
    expect(
      suggestedTitle(flatDraft({ propertyType: 'plot', areaValue: '200', areaUnit: 'gaj' })),
    ).toBe('Plot 200 gaj in Sector 49');
    expect(suggestedTitle(emptyDraft())).toBe('');
  });
});

describe('listingToDraft (edit)', () => {
  const saved = listingDetail({
    title: '3 BHK Flat in Sector 49',
    description: 'Park facing',
    possession: 'ready_to_move',
    reraNumber: 'RERA-GGM-1',
    parkingCount: 2,
    photos: [
      { url: '/uploads/a.jpg', width: 800, height: 600 },
      { url: '/uploads/b.jpg', width: null, height: null },
    ],
  });

  it('saare fields bhar jaate hain; photos pehle se uploaded', () => {
    const d = listingToDraft(saved);
    expect(d).toMatchObject({
      listingType: 'sale',
      bhk: 3,
      areaValue: '1650',
      floor: '4',
      price: '18500000',
      maintenanceMonthly: '4500',
      securityDeposit: '',
      facing: 'east',
      title: '3 BHK Flat in Sector 49',
      description: 'Park facing',
    });
    expect(d.photos.map((p) => p.uploaded)).toEqual([
      { url: '/uploads/a.jpg', width: 800, height: 600 },
      { url: '/uploads/b.jpg' },
    ]);
    expect(stepErrors(d, 'photos')).toEqual({});
  });

  it('wapas input: wizard ke bahar wale fields (RERA, parking, lift…) mit-te nahi', () => {
    const d = listingToDraft(saved);
    const input = draftToInput(
      d,
      d.photos.map((p) => p.uploaded!),
    );
    expect(createListingSchema.safeParse(input).success).toBe(true);
    expect(input).toMatchObject({
      possession: 'ready_to_move',
      reraNumber: 'RERA-GGM-1',
      parkingCount: 2,
      hasLift: true,
      price: 18_500_000,
    });
    expect(input).not.toHaveProperty('ownership');
  });
});

describe('makeCover', () => {
  it('chuni photo pehle, baaki ka order same', () => {
    const photos = ['a', 'b', 'c'].map((k) => ({
      key: k,
      image: { uri: k, width: 1, height: 1 },
    }));
    expect(makeCover(photos, 'c').map((p) => p.key)).toEqual(['c', 'a', 'b']);
    expect(makeCover(photos, 'x')).toBe(photos);
  });
});
