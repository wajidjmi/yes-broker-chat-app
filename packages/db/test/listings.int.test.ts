import { randomUUID } from 'node:crypto';
import { createListingSchema, type CreateListingInput } from '@yes-broker/schemas';
import { afterAll, beforeAll, describe, expect, it, inject } from 'vitest';
import {
  createDb,
  createListing,
  getListing,
  listListings,
  upsertUserByPhone,
  updateUserProfile,
  type Database,
} from '../src';
import { uniqueTestPhone } from '../src/testing';

let db: Database;

beforeAll(() => {
  db = createDb(inject('databaseUrl'), { max: 5 });
});

afterAll(async () => {
  await db?.$client.end();
});

const newBroker = async () => {
  const u = await upsertUserByPhone(db, uniqueTestPhone());
  return (await updateUserProfile(db, u.id, { name: 'Ramesh Broker', role: 'broker' }))!;
};

/** Har test ki apni city — doosre tests ki listings feed mein na aayein */
const uniqueCity = () => `TestCity ${randomUUID().slice(0, 8)}`;

// Sector 45, Gurugram ke aas-paas
const GURGAON = { lat: 28.4421, lng: 77.0636 };

const input = (city: string, overrides: Partial<CreateListingInput> = {}) =>
  createListingSchema.parse({
    listingType: 'sale',
    propertyType: 'flat',
    title: '3 BHK Flat in Sector 45',
    bhk: 3,
    area: { value: 1650, unit: 'sqft', kind: 'super_built_up' },
    floor: 4,
    totalFloors: 12,
    price: 18_500_000,
    location: {
      ...GURGAON,
      address: 'Tower B, Sector 45',
      locality: 'Sector 45',
      city,
      pincode: '122003',
    },
    ...overrides,
  } satisfies CreateListingInput);

describe('createListing / getListing', () => {
  it('listing save hoti hai, rate/sqft aur area apne aap, photos order mein', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const created = await createListing(
      db,
      broker.id,
      input(city, {
        photos: [{ url: '/uploads/a.jpg' }, { url: '/uploads/b.jpg', width: 800, height: 600 }],
      }),
    );

    expect(created).toMatchObject({
      listingType: 'sale',
      bhk: 3,
      price: 18_500_000,
      pricePerSqft: 11212,
      areaSqft: 1650,
      city,
      location: GURGAON,
      photoCount: 2,
      coverPhoto: { url: '/uploads/a.jpg' },
      postedBy: { id: broker.id, name: 'Ramesh Broker', role: 'broker' },
      status: 'active',
    });
    expect(created.photos.map((p) => p.url)).toEqual(['/uploads/a.jpg', '/uploads/b.jpg']);
    expect(await getListing(db, created.id)).toEqual(created);
  });

  it('gaj mein plot ka area sqft mein bhi save hota hai', async () => {
    const broker = await newBroker();
    const plot = await createListing(
      db,
      broker.id,
      input(uniqueCity(), {
        propertyType: 'plot',
        bhk: undefined,
        floor: undefined,
        totalFloors: undefined,
        area: { value: 200, unit: 'gaj', kind: 'plot' },
        plotDimensions: { lengthFt: 60, widthFt: 30 },
        price: 24_000_000,
        isCornerPlot: true,
      }),
    );
    expect(plot).toMatchObject({
      areaSqft: 1800,
      pricePerSqft: 13333,
      plotDimensions: { lengthFt: 60, widthFt: 30 },
    });
  });

  it('na mili to undefined', async () => {
    expect(await getListing(db, randomUUID())).toBeUndefined();
  });
});

describe('listListings (feed)', () => {
  it('naye pehle, aur cursor se agla page (koi repeat ya miss nahi)', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push((await createListing(db, broker.id, input(city))).id);

    const p1 = await listListings(db, { city, limit: 2, radiusKm: 25 });
    const p2 = await listListings(db, { city, limit: 2, radiusKm: 25, cursor: p1.nextCursor! });
    const p3 = await listListings(db, { city, limit: 2, radiusKm: 25, cursor: p2.nextCursor! });

    expect([...p1.items, ...p2.items, ...p3.items].map((l) => l.id)).toEqual([...ids].reverse());
    expect(p3.nextCursor).toBeNull();
  });

  it('category: buy / rent / plot alag-alag', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const sale = await createListing(db, broker.id, input(city));
    const rent = await createListing(
      db,
      broker.id,
      input(city, { listingType: 'rent', price: 38_000 }),
    );
    const plot = await createListing(
      db,
      broker.id,
      input(city, {
        propertyType: 'plot',
        bhk: undefined,
        floor: undefined,
        totalFloors: undefined,
        area: { value: 200, unit: 'gaj', kind: 'plot' },
      }),
    );
    const ids = async (category: 'buy' | 'rent' | 'plot') =>
      (await listListings(db, { city, category, limit: 20, radiusKm: 25 })).items.map((l) => l.id);

    expect(await ids('buy')).toEqual([sale.id]);
    expect(await ids('rent')).toEqual([rent.id]);
    expect(await ids('plot')).toEqual([plot.id]);
  });

  it('search (q) title/locality mein, aur % jaisa character literal', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const a = await createListing(
      db,
      broker.id,
      input(city, { title: '3 BHK Flat in Orchid Petals' }),
    );
    await createListing(
      db,
      broker.id,
      input(city, { title: '2 BHK Flat in Malibu Towne', bhk: 2 }),
    );

    expect(
      (await listListings(db, { city, q: 'orchid', limit: 20, radiusKm: 25 })).items.map(
        (l) => l.id,
      ),
    ).toEqual([a.id]);
    expect((await listListings(db, { city, q: '100%', limit: 20, radiusKm: 25 })).items).toEqual(
      [],
    );
  });

  it('"paas mein": radius ke andar wali, distance ke saath', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const near = await createListing(db, broker.id, input(city));
    await createListing(
      db,
      broker.id,
      input(city, {
        location: {
          lat: 19.076,
          lng: 72.8777,
          address: 'Bandra West',
          locality: 'Bandra',
          city,
          pincode: '400050',
        },
      }),
    );

    const res = await listListings(db, {
      city,
      lat: 28.4595,
      lng: 77.0266,
      radiusKm: 10,
      limit: 20,
    });
    expect(res.items.map((l) => l.id)).toEqual([near.id]);
    expect(res.items[0]!.distanceKm).toBeGreaterThan(3);
    expect(res.items[0]!.distanceKm).toBeLessThan(6);
  });

  it('city match case-insensitive', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(db, broker.id, input(city));
    expect(
      (await listListings(db, { city: city.toUpperCase(), limit: 20, radiusKm: 25 })).items.map(
        (x) => x.id,
      ),
    ).toEqual([l.id]);
  });
});
