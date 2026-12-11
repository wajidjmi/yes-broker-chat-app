import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ListingCard as Listing } from '@yes-broker/schemas';
import { ListingCard } from './listing-card';

const listing = (overrides: Partial<Listing> = {}): Listing => {
  const base: Listing = {
    offers: [],
    propertyTypes: [],
    id: 'l1',
    status: 'active',
    listingType: 'sale',
    propertyType: 'flat',
    title: '3 BHK Flat in Orchid Petals',
    bhk: 3,
    areaValue: 1650,
    areaUnit: 'sqft',
    areaKind: 'super_built_up',
    areaSqft: 1650,
    floor: 4,
    totalFloors: 12,
    price: 18_500_000,
    pricePerSqft: 11212,
    isNegotiable: false,
    locality: 'Sector 49',
    city: 'Gurugram',
    location: { lat: 28.44, lng: 77.06 },
    coverPhoto: null,
    photoCount: 0,
    postedBy: { id: 'u1', name: 'Ramesh', role: 'broker' },
    createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    distanceKm: null,
    ...overrides,
  };
  // Ek hi offer / type wale purane fixtures — offers aur propertyTypes unhi se
  return {
    ...base,
    offers: overrides.offers ?? [
      {
        listingType: base.listingType,
        price: base.price,
        pricePerSqft: base.pricePerSqft,
        securityDeposit: null,
      },
    ],
    propertyTypes: overrides.propertyTypes ?? [base.propertyType],
  };
};

describe('ListingCard', () => {
  it('price, rate/sqft, tag, BHK/area/floor aur poster dikhata hai', async () => {
    await render(<ListingCard listing={listing()} isMine={false} onChat={jest.fn()} />);
    expect(screen.getByText('₹1.85 Cr')).toBeTruthy();
    expect(screen.getByText('₹11,212/sqft')).toBeTruthy();
    expect(screen.getByText('SALE')).toBeTruthy();
    expect(screen.getByText('3 BHK')).toBeTruthy();
    expect(screen.getByText('1,650 sqft')).toBeTruthy();
    expect(screen.getByText('4 / 12')).toBeTruthy();
    expect(screen.getByText('Ramesh · Broker · Posted 2h ago')).toBeTruthy();
  });

  it('rent pe monthly price, rate/sqft nahi', async () => {
    await render(
      <ListingCard listing={listing({ listingType: 'rent', price: 38_000 })} isMine={false} />,
    );
    expect(screen.getByText('₹38,000/month')).toBeTruthy();
    expect(screen.queryByText(/\/sqft/)).toBeNull();
  });

  it('plot pe BHK aur floor nahi', async () => {
    await render(
      <ListingCard
        listing={listing({
          title: 'Plot 200 gaj in Sector 57',
          propertyType: 'plot',
          bhk: null,
          floor: null,
          totalFloors: null,
          areaValue: 200,
          areaUnit: 'gaj',
        })}
        isMine={false}
      />,
    );
    expect(screen.queryByText(/BHK/)).toBeNull();
    expect(screen.getByText('200 gaj')).toBeTruthy();
  });

  it('"Chat" dabane pe listing ke saath callback', async () => {
    const onChat = jest.fn();
    await render(<ListingCard listing={listing()} isMine={false} onChat={onChat} />);
    await fireEvent.press(screen.getByLabelText('Chat about 3 BHK Flat in Orchid Petals'));
    expect(onChat).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
  });

  it('apni listing pe Chat nahi, "Aapki listing" dikhta hai', async () => {
    await render(<ListingCard listing={listing()} isMine onChat={jest.fn()} />);
    expect(screen.queryByLabelText(/Chat about/)).toBeNull();
    expect(screen.getByText('Your listing')).toBeTruthy();
  });

  it('"paas mein" search pe distance', async () => {
    await render(<ListingCard listing={listing({ distanceKm: 3.4 })} isMine={false} />);
    expect(screen.getByText('Sector 49, Gurugram · 3.4 km')).toBeTruthy();
  });

  it('Sale + Rent: tag mein dono, neeche "Also for Rent" ki price', async () => {
    await render(
      <ListingCard
        listing={listing({
          offers: [
            { listingType: 'sale', price: 18_500_000, pricePerSqft: 11212, securityDeposit: null },
            { listingType: 'rent', price: 45_000, pricePerSqft: 27, securityDeposit: 90_000 },
          ],
        })}
        isMine={false}
      />,
    );
    expect(screen.getByText('SALE · RENT')).toBeTruthy();
    expect(screen.getByText('Also for Rent: ₹45,000/month')).toBeTruthy();
  });
});
