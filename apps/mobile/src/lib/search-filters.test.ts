import { activeChips, emptyFilters, toFeedQuery, type SearchFilters } from './search-filters';

const f = (o: Partial<SearchFilters> = {}): SearchFilters => ({ ...emptyFilters(), ...o });

describe('toFeedQuery', () => {
  it('khaali filters → sirf sort', () => {
    expect(toFeedQuery(f(), '  ')).toEqual({ sort: 'newest' });
  });

  it('saare filters API query mein', () => {
    expect(
      toFeedQuery(
        f({
          for: 'buy',
          propertyTypes: ['flat'],
          bhk: [3, 5],
          minPrice: '1,00,00,000',
          maxPrice: '20000000',
          minArea: '1200',
          postedBy: ['owner'],
          readyToMove: true,
          sort: 'price_asc',
        }),
        ' sector 49 ',
      ),
    ).toEqual({
      q: 'sector 49',
      listingTypes: ['sale', 'resale'],
      propertyTypes: ['flat'],
      bhk: [3, 5],
      minPrice: 10_000_000,
      maxPrice: 20_000_000,
      minAreaSqft: 1200,
      postedBy: ['owner'],
      readyToMove: true,
      sort: 'price_asc',
    });
  });

  it('galat number ignore hota hai', () => {
    expect(toFeedQuery(f({ minPrice: 'abc', maxArea: '-5' }), '')).toEqual({ sort: 'newest' });
  });
});

describe('activeChips', () => {
  it('har filter ka chip, aur ✕ pe wahi hatta hai', () => {
    const filters = f({
      for: 'rent',
      bhk: [3, 2],
      minPrice: '10000000',
      maxPrice: '20000000',
      readyToMove: true,
    });
    const chips = activeChips(filters);
    expect(chips.map((c) => c.label)).toEqual([
      'Rent',
      '2 BHK',
      '3 BHK',
      '₹1 Cr – ₹2 Cr',
      'Ready to move',
    ]);

    const withoutThree = chips.find((c) => c.label === '3 BHK')!.clear(filters);
    expect(withoutThree.bhk).toEqual([2]);
    expect(chips.find((c) => c.key === 'price')!.clear(filters)).toMatchObject({
      minPrice: '',
      maxPrice: '',
    });
  });

  it('sirf max / sirf min budget', () => {
    expect(activeChips(f({ maxPrice: '5000000' }))[0]!.label).toBe('Under ₹50 L');
    expect(activeChips(f({ minArea: '2000' }))[0]!.label).toBe('Over 2000 sqft');
  });

  it('5+ aur 1 RK', () => {
    expect(activeChips(f({ bhk: [0, 5] })).map((c) => c.label)).toEqual(['1 RK', '5+ BHK']);
  });
});
