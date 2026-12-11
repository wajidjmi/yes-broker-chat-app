import type { ListingDetail } from '@yes-broker/schemas';

// Tests ka shared data — ek jagah, taaki naya field aaye to sirf yahan badle

export const listingDetail = (o: Partial<ListingDetail> = {}): ListingDetail => {
  const base: ListingDetail = {
    offers: [],
    propertyTypes: [],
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
  };
  // Ek hi offer / type wale purane fixtures — offers aur propertyTypes unhi se
  return {
    ...base,
    offers: o.offers ?? [
      {
        listingType: base.listingType,
        price: base.price,
        pricePerSqft: base.pricePerSqft,
        securityDeposit: base.securityDeposit,
      },
    ],
    propertyTypes: o.propertyTypes ?? [base.propertyType],
  };
};
