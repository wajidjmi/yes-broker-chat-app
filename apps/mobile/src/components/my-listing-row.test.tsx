import { fireEvent, render, screen } from '@testing-library/react-native';
import type { MyListing } from '@yes-broker/schemas';
import { MyListingRow } from './my-listing-row';

const listing = (o: Partial<MyListing> = {}): MyListing => {
  const base: MyListing = {
    offers: [],
    propertyTypes: [],
    id: 'l1',
    status: 'active',
    listingType: 'sale',
    propertyType: 'flat',
    title: '3 BHK Flat in Sector 49',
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
    createdAt: '2026-12-10T10:00:00Z',
    distanceKm: null,
    viewsCount: 1,
    leadsCount: 3,
    ...o,
  };
  // Ek hi offer / type wale purane fixtures — offers aur propertyTypes unhi se
  return {
    ...base,
    offers: o.offers ?? [
      {
        listingType: base.listingType,
        price: base.price,
        pricePerSqft: base.pricePerSqft,
        securityDeposit: null,
      },
    ],
    propertyTypes: o.propertyTypes ?? [base.propertyType],
  };
};

describe('MyListingRow', () => {
  it('status, views/leads (singular/plural), sale pe "Mark sold", Edit', async () => {
    const onSetStatus = jest.fn();
    const onEdit = jest.fn();
    await render(
      <MyListingRow
        listing={listing()}
        busy={false}
        onOpen={jest.fn()}
        onSetStatus={onSetStatus}
        onEdit={onEdit}
      />,
    );
    expect(screen.getByText('● Live')).toBeTruthy();
    expect(screen.getByText('1 view')).toBeTruthy();
    expect(screen.getByText('3 leads')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mark sold'));
    expect(onSetStatus).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }), 'sold');
    await fireEvent.press(screen.getByText('Edit'));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
  });

  it('rent pe "Mark rented"', async () => {
    await render(
      <MyListingRow
        listing={listing({ listingType: 'rent' })}
        busy={false}
        onOpen={jest.fn()}
        onSetStatus={jest.fn()}
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText('Mark rented')).toBeTruthy();
  });

  it('sold listing → "Make live again"', async () => {
    const onSetStatus = jest.fn();
    await render(
      <MyListingRow
        listing={listing({ status: 'sold' })}
        busy={false}
        onOpen={jest.fn()}
        onSetStatus={onSetStatus}
        onEdit={jest.fn()}
      />,
    );
    expect(screen.getByText('● Sold')).toBeTruthy();
    expect(screen.queryByText('Edit')).toBeNull();
    await fireEvent.press(screen.getByText('Make live again'));
    expect(onSetStatus).toHaveBeenCalledWith(expect.anything(), 'active');
  });

  it('Sale + Rent wali listing: "Mark sold" aur "Mark rented" dono', async () => {
    const onSetStatus = jest.fn();
    await render(
      <MyListingRow
        listing={listing({
          offers: [
            { listingType: 'sale', price: 1, pricePerSqft: 1, securityDeposit: null },
            { listingType: 'rent', price: 1, pricePerSqft: 1, securityDeposit: null },
          ],
        })}
        busy={false}
        onOpen={jest.fn()}
        onSetStatus={onSetStatus}
        onEdit={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByText('Mark rented'));
    expect(onSetStatus).toHaveBeenCalledWith(expect.anything(), 'rented');
    expect(screen.getByText('Mark sold')).toBeTruthy();
  });
});
