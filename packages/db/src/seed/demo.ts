import { createListingSchema, type CreateListingInput, type UserRole } from '@yes-broker/schemas';
import { and, eq, inArray, like, ne } from 'drizzle-orm';
import type { Database } from '../client';
import { createListing } from '../repos/listings';
import { updateUserProfile, upsertUserByPhone } from '../repos/users';
import { listings } from '../schema';

// Demo data: app ko khaali na dikhe — har category (Buy, Rent, Plot, Shop, PG) mein kuch listings.
// `pnpm db:seed` se chalta hai; dobara chalao to purani demo listings hat ke nayi banti hain (duplicate nahi).

/** Demo users ke fixed numbers (inse login bhi kar sakte ho, OTP 123456) */
export const DEMO_USERS: { phone: string; name: string; role: UserRole; companyName?: string }[] = [
  { phone: '+919000000001', name: 'Rajesh Sharma', role: 'broker', companyName: 'Sharma Realty' },
  { phone: '+919000000002', name: 'Priya Mehta', role: 'owner' },
  {
    phone: '+919000000003',
    name: 'Vikram Singh',
    role: 'builder',
    companyName: 'Skyline Builders',
  },
];

/** Photo folder mein file ke naam ka pehla hissa — "flat-1.jpg" → flat */
export type PhotoTag = 'flat' | 'villa' | 'house' | 'plot' | 'shop' | 'office' | 'pg';

interface DemoListing {
  by: number;
  photoTag: PhotoTag;
  daysAgo: number;
  input: Omit<CreateListingInput, 'photos'>;
}

const loc = (
  lat: number,
  lng: number,
  locality: string,
  city: string,
  pincode: string,
  address: string,
) => ({ lat, lng, locality, city, pincode, address });

export const DEMO_LISTINGS: DemoListing[] = [
  {
    by: 0,
    photoTag: 'flat',
    daysAgo: 0,
    input: {
      propertyTypes: ['flat'],
      title: '3 BHK Flat in Sector 49, Orchid Petals',
      description: 'Park facing corner flat, modular kitchen, 2 covered parkings, club with pool.',
      bhk: 3,
      area: { value: 1850, unit: 'sqft', kind: 'super_built_up' },
      floor: 7,
      totalFloors: 14,
      hasLift: true,
      facing: 'east',
      offers: [
        { listingType: 'sale', price: 19_500_000 },
        { listingType: 'rent', price: 55_000, securityDeposit: 110_000 },
      ],
      isNegotiable: true,
      maintenanceMonthly: 5500,
      furnishing: 'semi_furnished',
      possession: 'ready_to_move',
      parkingCount: 2,
      location: loc(
        28.4136,
        77.0451,
        'Sector 49',
        'Gurugram',
        '122018',
        'Tower C, Orchid Petals, Sohna Road',
      ),
    },
  },
  {
    by: 1,
    photoTag: 'flat',
    daysAgo: 1,
    input: {
      propertyTypes: ['flat'],
      title: '2 BHK Flat for Rent in Sector 62',
      description: 'Fully furnished, near metro, family preferred. Power backup and 24x7 security.',
      bhk: 2,
      area: { value: 1150, unit: 'sqft', kind: 'carpet' },
      floor: 3,
      totalFloors: 10,
      hasLift: true,
      facing: 'north',
      offers: [{ listingType: 'rent', price: 28_000, securityDeposit: 56_000 }],
      maintenanceMonthly: 2500,
      furnishing: 'fully_furnished',
      preferredTenants: ['family'],
      petsAllowed: false,
      location: loc(28.6271, 77.3727, 'Sector 62', 'Noida', '201309', 'Block B, Ajnara Homes'),
    },
  },
  {
    by: 2,
    photoTag: 'villa',
    daysAgo: 2,
    input: {
      propertyTypes: ['villa'],
      title: '4 BHK Villa with Garden in Sector 57',
      description: 'Independent villa, private garden, servant room, 3 car parking.',
      bhk: 4,
      area: { value: 350, unit: 'sqyd', kind: 'built_up' },
      floor: 0,
      totalFloors: 3,
      facing: 'north_east',
      offers: [{ listingType: 'sale', price: 52_500_000 }],
      isNegotiable: false,
      furnishing: 'semi_furnished',
      possession: 'ready_to_move',
      ownership: 'freehold',
      parkingCount: 3,
      location: loc(28.4255, 77.0807, 'Sector 57', 'Gurugram', '122003', 'Villa 21, Sushant Lok 3'),
    },
  },
  {
    by: 0,
    photoTag: 'plot',
    daysAgo: 3,
    input: {
      propertyTypes: ['plot'],
      title: 'Corner Plot 200 gaj in Sector 70A',
      description: 'HUDA approved, 30 ft road on two sides, ready for registry.',
      area: { value: 200, unit: 'gaj', kind: 'plot' },
      plotDimensions: { lengthFt: 60, widthFt: 30 },
      roadWidthFt: 30,
      isCornerPlot: true,
      facing: 'south',
      offers: [{ listingType: 'sale', price: 24_000_000 }],
      isNegotiable: true,
      ownership: 'freehold',
      location: loc(28.3967, 77.0154, 'Sector 70A', 'Gurugram', '122101', 'Plot 14, Block D'),
    },
  },
  {
    by: 0,
    photoTag: 'shop',
    daysAgo: 4,
    input: {
      propertyTypes: ['shop', 'office'],
      title: 'Ground Floor Shop / Office on Main Market Road',
      description:
        'High footfall market, 12 ft frontage, washroom inside. Works as a shop or an office.',
      area: { value: 420, unit: 'sqft', kind: 'carpet' },
      floor: 0,
      totalFloors: 3,
      roadWidthFt: 60,
      facing: 'west',
      offers: [{ listingType: 'rent', price: 65_000, securityDeposit: 390_000 }],
      location: loc(28.5672, 77.3211, 'Sector 18', 'Noida', '201301', 'Shop 7, Atta Market'),
    },
  },
  {
    by: 2,
    photoTag: 'office',
    daysAgo: 5,
    input: {
      propertyTypes: ['office'],
      title: 'Furnished Office Space on Golf Course Road',
      description: '40 workstations, 2 cabins, conference room, building cafeteria.',
      area: { value: 2400, unit: 'sqft', kind: 'super_built_up' },
      floor: 9,
      totalFloors: 18,
      hasLift: true,
      offers: [{ listingType: 'lease', price: 240_000, securityDeposit: 1_440_000 }],
      maintenanceMonthly: 24_000,
      furnishing: 'fully_furnished',
      parkingCount: 4,
      location: loc(
        28.4595,
        77.0997,
        'Sector 43',
        'Gurugram',
        '122009',
        'Tower A, Golf Course Road',
      ),
    },
  },
  {
    by: 1,
    photoTag: 'pg',
    daysAgo: 6,
    input: {
      propertyTypes: ['flat'],
      title: 'PG for Working Professionals near Cyber City',
      description: 'Twin sharing, meals included, Wi-Fi, housekeeping, AC rooms.',
      bhk: 1,
      area: { value: 220, unit: 'sqft', kind: 'carpet' },
      floor: 2,
      totalFloors: 4,
      offers: [{ listingType: 'pg', price: 14_500, securityDeposit: 14_500 }],
      furnishing: 'fully_furnished',
      preferredTenants: ['bachelor_male', 'bachelor_female'],
      location: loc(28.4945, 77.0888, 'DLF Phase 2', 'Gurugram', '122002', 'House 112, U Block'),
    },
  },
  {
    by: 0,
    photoTag: 'house',
    daysAgo: 8,
    input: {
      propertyTypes: ['builder_floor'],
      title: '3 BHK Builder Floor in Greater Kailash',
      description: 'Second floor with lift, stilt parking, 10 years old, freehold.',
      bhk: 3,
      area: { value: 1600, unit: 'sqft', kind: 'built_up' },
      floor: 2,
      totalFloors: 4,
      hasLift: true,
      facing: 'east',
      offers: [{ listingType: 'resale', price: 38_000_000 }],
      isNegotiable: true,
      furnishing: 'semi_furnished',
      possession: 'ready_to_move',
      ownership: 'freehold',
      propertyAgeYears: 10,
      parkingCount: 1,
      location: loc(28.5482, 77.2386, 'Greater Kailash 2', 'New Delhi', '110048', 'M Block'),
    },
  },
  {
    by: 1,
    photoTag: 'house',
    daysAgo: 10,
    input: {
      propertyTypes: ['independent_house'],
      title: '3 BHK Independent House with Terrace',
      description: 'Ground plus one, private terrace, car parking, quiet lane.',
      bhk: 3,
      area: { value: 180, unit: 'sqyd', kind: 'built_up' },
      floor: 0,
      totalFloors: 2,
      offers: [{ listingType: 'rent', price: 45_000, securityDeposit: 90_000 }],
      furnishing: 'unfurnished',
      preferredTenants: ['family', 'company'],
      petsAllowed: true,
      location: loc(
        28.6139,
        77.0425,
        'Dwarka Sector 12',
        'New Delhi',
        '110078',
        'House 45, Pocket 2',
      ),
    },
  },
  {
    by: 2,
    photoTag: 'flat',
    daysAgo: 12,
    input: {
      propertyTypes: ['flat'],
      title: '2 BHK Under Construction near Dwarka Expressway',
      description: 'RERA registered project, possession Dec 2027, 20:80 payment plan.',
      bhk: 2,
      area: { value: 1290, unit: 'sqft', kind: 'super_built_up' },
      floor: 11,
      totalFloors: 25,
      hasLift: true,
      facing: 'north',
      offers: [{ listingType: 'sale', price: 11_800_000 }],
      possession: 'under_construction',
      possessionDate: '2027-12-31',
      reraNumber: 'GGM/582/314/2024/57',
      location: loc(
        28.4931,
        76.9866,
        'Sector 106',
        'Gurugram',
        '122006',
        'Skyline Heights, Tower 4',
      ),
    },
  },
];

/** Photos `{ tag → ["/uploads/demo-flat-1.jpg", …] }`; tag na mile to koi bhi */
export type DemoPhotos = Partial<Record<PhotoTag, string[]>>;

function photosFor(tag: PhotoTag, photos: DemoPhotos, offset: number): { url: string }[] {
  const pool = photos[tag]?.length ? photos[tag] : Object.values(photos).flat();
  if (!pool?.length) return [];
  const count = Math.min(3, pool.length);
  return Array.from({ length: count }, (_, i) => ({ url: pool[(offset + i) % pool.length]! }));
}

/** Demo users + listings banao. Pehle ki demo listings "removed" ho jaati hain (dobara chalana safe). */
export async function seedDemo(db: Database, photos: DemoPhotos = {}, now = new Date()) {
  const users = [];
  for (const u of DEMO_USERS) {
    const user = await upsertUserByPhone(db, u.phone);
    users.push(await updateUserProfile(db, user.id, u));
  }
  const ids = users.map((u) => u!.id);
  await db
    .update(listings)
    .set({ status: 'removed' })
    .where(and(inArray(listings.postedBy, ids), ne(listings.status, 'removed')));

  const created = [];
  for (const [i, d] of DEMO_LISTINGS.entries()) {
    const input = createListingSchema.parse({
      ...d.input,
      photos: photosFor(d.photoTag, photos, i),
    });
    const listing = await createListing(db, ids[d.by]!, input);
    // "Posted 3d ago" jaisa asli feel — alag-alag din
    const createdAt = new Date(now.getTime() - d.daysAgo * 86_400_000 - i * 3_600_000);
    await db.update(listings).set({ createdAt }).where(eq(listings.id, listing.id));
    created.push(listing.id);
  }
  return created;
}

/** E2E tests ki listings (title mein "E2E") feed se hatao — local DB saaf dikhe */
export async function hideE2eListings(db: Database) {
  const rows = await db
    .update(listings)
    .set({ status: 'removed' })
    .where(and(like(listings.title, '%E2E%'), ne(listings.status, 'removed')))
    .returning({ id: listings.id });
  return rows.length;
}
