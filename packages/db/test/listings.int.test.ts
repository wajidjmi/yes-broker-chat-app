import { randomUUID } from 'node:crypto';
import {
  createListingSchema,
  listListingsQuerySchema,
  upgradeLegacyListingInput,
} from '@yes-broker/schemas';
import { afterAll, beforeAll, describe, expect, it, inject } from 'vitest';
import {
  createDb,
  createListing,
  getListing,
  getOrCreateDirectConversation,
  listListings,
  listMyListings,
  recordListingView,
  updateListing,
  updateListingStatus,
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

/** Asli query parsing (defaults: sort newest, limit 20) ke saath feed */
const feed = (query: Record<string, unknown>) =>
  listListings(db, listListingsQuerySchema.parse(query));

const newBroker = async () => {
  const u = await upsertUserByPhone(db, uniqueTestPhone());
  return (await updateUserProfile(db, u.id, { name: 'Ramesh Broker', role: 'broker' }))!;
};

/** Har test ki apni city — doosre tests ki listings feed mein na aayein */
const uniqueCity = () => `TestCity ${randomUUID().slice(0, 8)}`;

// Sector 45, Gurugram ke aas-paas
const GURGAON = { lat: 28.4421, lng: 77.0636 };

/** Overrides purane format (listingType / price / propertyType) mein bhi de sakte ho — test chhote rahein */
const input = (city: string, overrides: Record<string, unknown> = {}) =>
  createListingSchema.parse(
    upgradeLegacyListingInput({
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
    }),
  );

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

    const p1 = await feed({ city, limit: 2, radiusKm: 25 });
    const p2 = await feed({ city, limit: 2, radiusKm: 25, cursor: p1.nextCursor! });
    const p3 = await feed({ city, limit: 2, radiusKm: 25, cursor: p2.nextCursor! });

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
      (await feed({ city, category, limit: 20, radiusKm: 25 })).items.map((l) => l.id);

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
      (await feed({ city, q: 'orchid', limit: 20, radiusKm: 25 })).items.map((l) => l.id),
    ).toEqual([a.id]);
    expect((await feed({ city, q: '100%', limit: 20, radiusKm: 25 })).items).toEqual([]);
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

    const res = await feed({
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
      (await feed({ city: city.toUpperCase(), limit: 20, radiusKm: 25 })).items.map((x) => x.id),
    ).toEqual([l.id]);
  });
});

describe('search filters + sort', () => {
  async function seed() {
    const broker = await newBroker();
    const owner = await upsertUserByPhone(db, uniqueTestPhone());
    await updateUserProfile(db, owner.id, { name: 'Suresh Owner', role: 'owner' });
    const city = uniqueCity();
    const two = await createListing(
      db,
      broker.id,
      input(city, {
        bhk: 2,
        price: 9_000_000,
        area: { value: 1100, unit: 'sqft', kind: 'super_built_up' },
      }),
    );
    const three = await createListing(
      db,
      owner.id,
      input(city, { bhk: 3, price: 18_500_000, possession: 'ready_to_move' }),
    );
    const five = await createListing(
      db,
      broker.id,
      input(city, {
        bhk: 6,
        price: 45_000_000,
        area: { value: 4000, unit: 'sqft', kind: 'super_built_up' },
      }),
    );
    const rent = await createListing(
      db,
      broker.id,
      input(city, { listingType: 'rent', bhk: 2, price: 38_000 }),
    );
    return { city, two, three, five, rent };
  }
  const ids = (p: { items: { id: string }[] }) => p.items.map((l) => l.id);

  it('BHK (5 = 5+), price range, area range', async () => {
    const { city, two, three, five } = await seed();
    expect(ids(await feed({ city, listingTypes: 'sale', bhk: '3,5' }))).toEqual([
      five.id,
      three.id,
    ]);
    expect(ids(await feed({ city, minPrice: '10000000', maxPrice: '20000000' }))).toEqual([
      three.id,
    ]);
    expect(
      ids(await feed({ city, listingTypes: 'sale', minAreaSqft: '1500', maxAreaSqft: '2000' })),
    ).toEqual([three.id]);
    expect(ids(await feed({ city, listingTypes: 'sale', maxAreaSqft: '1200' }))).toEqual([two.id]);
  });

  it('kisne post kiya (owner/broker) aur ready to move', async () => {
    const { city, three } = await seed();
    expect(ids(await feed({ city, postedBy: 'owner' }))).toEqual([three.id]);
    expect(ids(await feed({ city, readyToMove: 'true' }))).toEqual([three.id]);
  });

  it('price low→high aur high→low, pages ke saath (repeat/miss nahi)', async () => {
    const { city, two, three, five } = await seed();
    const q = { city, listingTypes: 'sale,resale', limit: 2 };
    const asc1 = await feed({ ...q, sort: 'price_asc' });
    const asc2 = await feed({ ...q, sort: 'price_asc', cursor: asc1.nextCursor });
    expect([...ids(asc1), ...ids(asc2)]).toEqual([two.id, three.id, five.id]);
    expect(asc2.nextCursor).toBeNull();

    const desc1 = await feed({ ...q, sort: 'price_desc' });
    const desc2 = await feed({ ...q, sort: 'price_desc', cursor: desc1.nextCursor });
    expect([...ids(desc1), ...ids(desc2)]).toEqual([five.id, three.id, two.id]);
  });

  it('total sirf pehle page pe', async () => {
    const { city } = await seed();
    const p1 = await feed({ city, limit: 2 });
    expect(p1.total).toBe(4);
    expect((await feed({ city, limit: 2, cursor: p1.nextCursor })).total).toBeNull();
  });

  it('dusre sort ka cursor ignore (pehla page)', async () => {
    const { city } = await seed();
    const p1 = await feed({ city, limit: 2, sort: 'price_asc' });
    const wrong = await feed({ city, limit: 2, sort: 'newest', cursor: p1.nextCursor });
    expect(ids(wrong)).toEqual(ids(await feed({ city, limit: 2 })));
  });
});

describe('my listings, views, leads, status', () => {
  it('views: ek user din mein ek baar (baar-baar kholo to bhi 1), apna view nahi; leads = chats', async () => {
    const broker = await newBroker();
    const buyer = await upsertUserByPhone(db, uniqueTestPhone());
    const buyer2 = await upsertUserByPhone(db, uniqueTestPhone());
    const listing = await createListing(db, broker.id, input(uniqueCity()));

    await recordListingView(db, listing.id, buyer.id);
    await recordListingView(db, listing.id, buyer.id);
    await Promise.all([1, 2, 3].map(() => recordListingView(db, listing.id, buyer2.id)));
    await recordListingView(db, listing.id, broker.id);
    await getOrCreateDirectConversation(db, {
      userA: buyer.id,
      userB: broker.id,
      listingId: listing.id,
    });

    const [mine] = await listMyListings(db, broker.id);
    expect(mine).toMatchObject({ id: listing.id, viewsCount: 2, leadsCount: 1 });
  });

  it('sold → feed se gayab, profile mein rehti hai; wapas active', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(db, broker.id, input(city));

    expect(await updateListingStatus(db, broker.id, l.id, 'sold')).toMatchObject({
      ok: true,
      listing: { status: 'sold' },
    });
    expect((await feed({ city })).items).toEqual([]);
    expect((await listMyListings(db, broker.id)).map((m) => m.status)).toEqual(['sold']);

    await updateListingStatus(db, broker.id, l.id, 'active');
    expect(ids1(await feed({ city }))).toEqual([l.id]);
  });

  it('dusre ki listing nahi badal sakte; sale ko "rented" nahi', async () => {
    const broker = await newBroker();
    const other = await newBroker();
    const l = await createListing(db, broker.id, input(uniqueCity()));
    expect(await updateListingStatus(db, other.id, l.id, 'sold')).toEqual({
      ok: false,
      reason: 'forbidden',
    });
    expect(await updateListingStatus(db, broker.id, l.id, 'rented')).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(await updateListingStatus(db, broker.id, randomUUID(), 'sold')).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });
});

describe('updateListing (edit)', () => {
  it('naya data + photos nayi order mein; khaali field hat jaata hai; status/date same', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(
      db,
      broker.id,
      input(city, {
        facing: 'east',
        photos: [{ url: '/uploads/a.jpg' }, { url: '/uploads/b.jpg' }],
      }),
    );
    await updateListingStatus(db, broker.id, l.id, 'sold');

    const res = await updateListing(
      db,
      broker.id,
      l.id,
      input(city, {
        title: '3 BHK Flat, price drop',
        price: 17_000_000,
        photos: [{ url: '/uploads/b.jpg' }, { url: '/uploads/c.jpg' }],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.listing).toMatchObject({
      id: l.id,
      title: '3 BHK Flat, price drop',
      price: 17_000_000,
      pricePerSqft: 10303,
      facing: null,
      status: 'sold',
      createdAt: l.createdAt,
      coverPhoto: { url: '/uploads/b.jpg' },
    });
    expect(res.listing.photos.map((p) => p.url)).toEqual(['/uploads/b.jpg', '/uploads/c.jpg']);
  });

  it('doosre ki listing 403, na mili 404', async () => {
    const broker = await newBroker();
    const other = await newBroker();
    const l = await createListing(db, broker.id, input(uniqueCity()));
    expect(await updateListing(db, other.id, l.id, input(uniqueCity()))).toEqual({
      ok: false,
      reason: 'forbidden',
    });
    expect(await updateListing(db, broker.id, randomUUID(), input(uniqueCity()))).toEqual({
      ok: false,
      reason: 'not_found',
    });
    expect((await getListing(db, l.id))!.title).toBe('3 BHK Flat in Sector 45');
  });
});

const ids1 = (p: { items: { id: string }[] }) => p.items.map((l) => l.id);

describe('multi-select: Sale + Rent (alag price), kai property types', () => {
  const both = (city: string, extra: Record<string, unknown> = {}) =>
    input(city, {
      offers: [
        { listingType: 'sale', price: 18_500_000 },
        { listingType: 'rent', price: 45_000, securityDeposit: 90_000 },
      ],
      ...extra,
    });

  it('dono offers save, har ek ka rate/sqft; card pe main (pehla) offer', async () => {
    const broker = await newBroker();
    const l = await createListing(db, broker.id, both(uniqueCity()));
    expect(l).toMatchObject({ listingType: 'sale', price: 18_500_000, securityDeposit: null });
    expect(l.offers).toEqual([
      { listingType: 'sale', price: 18_500_000, pricePerSqft: 11212, securityDeposit: null },
      { listingType: 'rent', price: 45_000, pricePerSqft: 27, securityDeposit: 90_000 },
    ]);
  });

  it('Buy mein bhi, Rent mein bhi — Rent mein card pe rent ki price; price filter us offer pe', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(db, broker.id, both(city));

    const [buy] = (await feed({ city, category: 'buy' })).items;
    expect(buy).toMatchObject({ id: l.id, listingType: 'sale', price: 18_500_000 });
    const [rent] = (await feed({ city, category: 'rent' })).items;
    expect(rent).toMatchObject({ id: l.id, listingType: 'rent', price: 45_000 });

    // Rent ₹50k tak: rent offer match (sale ki ₹1.85 Cr price se bahar nahi hoti)
    expect(ids1(await feed({ city, listingTypes: 'rent', maxPrice: 50_000 }))).toEqual([l.id]);
    // Sirf ₹50k tak (koi type nahi) → rent offer match, card pe rent
    const [cheap] = (await feed({ city, maxPrice: 50_000 })).items;
    expect(cheap).toMatchObject({ listingType: 'rent', price: 45_000 });
    expect(await feed({ city, listingTypes: 'sale', maxPrice: 50_000 })).toMatchObject({
      total: 0,
    });
  });

  it('price sort dikhne wale offer se, pages ke saath', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const a = await createListing(db, broker.id, both(city)); // rent 45k
    const b = await createListing(
      db,
      broker.id,
      input(city, { listingType: 'rent', price: 30_000 }),
    );
    const p1 = await feed({ city, category: 'rent', sort: 'price_desc', limit: 1 });
    const p2 = await feed({
      city,
      category: 'rent',
      sort: 'price_desc',
      limit: 1,
      cursor: p1.nextCursor,
    });
    expect([...ids1(p1), ...ids1(p2)]).toEqual([a.id, b.id]);
  });

  it('Shop + Office: dono filter mein milti hai; Commercial category mein ek hi baar', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(
      db,
      broker.id,
      input(city, {
        propertyTypes: ['shop', 'office'],
        bhk: undefined,
        listingType: 'rent',
        price: 90_000,
      }),
    );
    expect(ids1(await feed({ city, propertyTypes: 'office' }))).toEqual([l.id]);
    expect(ids1(await feed({ city, propertyTypes: 'shop' }))).toEqual([l.id]);
    expect(await feed({ city, category: 'commercial' })).toMatchObject({ total: 1 });
    expect((await getListing(db, l.id))!.propertyTypes).toEqual(['shop', 'office']);
  });

  it('status: Sale + Rent wali sold bhi ho sakti hai aur rented bhi; sirf sale wali rented nahi', async () => {
    const broker = await newBroker();
    const l = await createListing(db, broker.id, both(uniqueCity()));
    expect(await updateListingStatus(db, broker.id, l.id, 'rented')).toMatchObject({ ok: true });
    expect(await updateListingStatus(db, broker.id, l.id, 'sold')).toMatchObject({ ok: true });
    const sale = await createListing(db, broker.id, input(uniqueCity()));
    expect(await updateListingStatus(db, broker.id, sale.id, 'rented')).toMatchObject({
      ok: false,
      reason: 'invalid',
    });
  });

  it('edit: offers badlo (sale hata ke sirf rent) — purana offer gaya', async () => {
    const broker = await newBroker();
    const city = uniqueCity();
    const l = await createListing(db, broker.id, both(city));
    await updateListing(db, broker.id, l.id, input(city, { listingType: 'rent', price: 50_000 }));
    expect((await getListing(db, l.id))!.offers.map((o) => [o.listingType, o.price])).toEqual([
      ['rent', 50_000],
    ]);
    expect(await feed({ city, category: 'buy' })).toMatchObject({ total: 0 });
  });
});
