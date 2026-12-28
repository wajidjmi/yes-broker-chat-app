import type { NestExpressApplication } from '@nestjs/platform-express';
import type { CreateListingInput, ListingDetail, ListingsPage } from '@yes-broker/schemas';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, login, TINY_PNG, type TestUser } from './helpers';

let app: NestExpressApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

/** Purana format (listingType + price) — purane app ki compatibility bhi isi se test hoti hai */
const listingBody = (city: string, photos: { url: string }[] = []) => ({
  listingType: 'sale' as const,
  propertyType: 'flat' as const,
  title: '3 BHK Flat in Sector 45',
  bhk: 3,
  area: { value: 1650, unit: 'sqft' as const, kind: 'super_built_up' as const },
  floor: 4,
  totalFloors: 12,
  price: 18_500_000,
  location: {
    lat: 28.4421,
    lng: 77.0636,
    address: 'Tower B, Sector 45',
    locality: 'Sector 45',
    city,
    pincode: '122003',
  },
  photos,
});

async function postListing(user: TestUser, city = `ApiCity ${randomUUID().slice(0, 8)}`) {
  const res = await http().post('/v1/listings').set(user.auth).send(listingBody(city)).expect(201);
  return res.body as ListingDetail;
}

describe('POST /v1/media (photo upload)', () => {
  it('PNG upload → /uploads/... link, aur woh link khulta hai', async () => {
    const user = await login(app);
    const res = await http()
      .post('/v1/media')
      .set(user.auth)
      .attach('file', TINY_PNG, 'room.png')
      .expect(201);
    expect(res.body.url).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);

    const img = await http().get(res.body.url).expect(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['x-content-type-options']).toBe('nosniff');
  });

  it('photo ke naam pe text file reject (asli bytes check hote hain)', async () => {
    const user = await login(app);
    await http()
      .post('/v1/media')
      .set(user.auth)
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
  });

  it('bina file 400, bina login 401', async () => {
    const user = await login(app);
    await http().post('/v1/media').set(user.auth).expect(400);
    await http().post('/v1/media').attach('file', TINY_PNG, 'a.png').expect(401);
  });
});

describe('listings', () => {
  it('post karo (photo ke saath) → feed mein aur detail mein dikhe', async () => {
    const broker = await login(app);
    await http()
      .patch('/v1/me')
      .set(broker.auth)
      .send({ name: 'Ramesh Broker', role: 'broker' })
      .expect(200);
    const { body: photo } = await http()
      .post('/v1/media')
      .set(broker.auth)
      .attach('file', TINY_PNG, 'a.png');
    const city = `ApiCity ${randomUUID().slice(0, 8)}`;

    const created = (
      await http()
        .post('/v1/listings')
        .set(broker.auth)
        .send(listingBody(city, [photo]))
        .expect(201)
    ).body as ListingDetail;
    expect(created).toMatchObject({
      pricePerSqft: 11212,
      photoCount: 1,
      postedBy: { name: 'Ramesh Broker', role: 'broker' },
    });

    const buyer = await login(app);
    const feed = (
      await http().get('/v1/listings').query({ city, category: 'buy' }).set(buyer.auth).expect(200)
    ).body as ListingsPage;
    expect(feed.items.map((l) => l.id)).toEqual([created.id]);
    expect(feed.items[0]!.coverPhoto?.url).toBe(photo.url);

    const detail = await http().get(`/v1/listings/${created.id}`).set(buyer.auth).expect(200);
    expect(detail.body.address).toBe('Tower B, Sector 45');
  });

  it('galat data pe 400 aur field ka naam (plot mein BHK)', async () => {
    const user = await login(app);
    const res = await http()
      .post('/v1/listings')
      .set(user.auth)
      .send({
        ...listingBody('X City'),
        propertyType: 'plot',
        area: { value: 200, unit: 'gaj', kind: 'plot' },
      })
      .expect(400);
    expect(res.body.issues.map((i: { path: string }) => i.path)).toEqual(
      expect.arrayContaining(['bhk', 'floor']),
    );
  });

  it('galat query (sirf lat) pe 400, na mili listing 404, bina login 401', async () => {
    const user = await login(app);
    await http().get('/v1/listings').query({ lat: 28.4 }).set(user.auth).expect(400);
    await http().get(`/v1/listings/${randomUUID()}`).set(user.auth).expect(404);
    await http().get('/v1/listings').expect(401);
  });
});

describe('listing se chat', () => {
  it('"Chat" dabao → poster se chat, listing ke saath', async () => {
    const [broker, buyer] = [await login(app), await login(app)];
    const listing = await postListing(broker);

    const res = await http()
      .post('/v1/conversations')
      .set(buyer.auth)
      .send({ listingId: listing.id })
      .expect(201);
    expect(res.body).toMatchObject({ listingId: listing.id, peers: [{ id: broker.user.id }] });

    // Dobara dabao → wahi chat
    const again = await http()
      .post('/v1/conversations')
      .set(buyer.auth)
      .send({ listingId: listing.id })
      .expect(201);
    expect(again.body.id).toBe(res.body.id);
  });

  it('apni hi listing pe chat nahi', async () => {
    const broker = await login(app);
    const listing = await postListing(broker);
    await http()
      .post('/v1/conversations')
      .set(broker.auth)
      .send({ listingId: listing.id })
      .expect(400);
  });
});

describe('listing pe Call (number masking)', () => {
  it('doosre ki listing pe call: dev mode message, number kabhi response mein nahi', async () => {
    const [poster, buyer] = [await login(app), await login(app)];
    await http().patch('/v1/me').set(poster.auth).send({ name: 'Kumar Broker' }).expect(200);
    const listing = await postListing(poster);

    const res = await http().post(`/v1/listings/${listing.id}/call`).set(buyer.auth).expect(201);
    expect(res.body).toEqual({ status: 'dev', message: expect.stringContaining('Kumar Broker') });
    expect(JSON.stringify(res.body)).not.toMatch(/\+91|\d{10}/);
  });

  it('apni listing 400, band listing 409, na mili 404, bina login 401', async () => {
    const [poster, buyer] = [await login(app), await login(app)];
    const listing = await postListing(poster);
    await http().post(`/v1/listings/${listing.id}/call`).set(poster.auth).expect(400);
    await http()
      .patch(`/v1/listings/${listing.id}/status`)
      .set(poster.auth)
      .send({ status: 'sold' })
      .expect(200);
    await http().post(`/v1/listings/${listing.id}/call`).set(buyer.auth).expect(409);
    await http().post(`/v1/listings/${randomUUID()}/call`).set(buyer.auth).expect(404);
    await http().post(`/v1/listings/${listing.id}/call`).expect(401);
  });

  it('ek ghante mein 10 se zyada calls nahi (429)', async () => {
    const [poster, buyer] = [await login(app), await login(app)];
    const listing = await postListing(poster);
    for (let i = 0; i < 10; i++)
      await http().post(`/v1/listings/${listing.id}/call`).set(buyer.auth).expect(201);
    const res = await http().post(`/v1/listings/${listing.id}/call`).set(buyer.auth).expect(429);
    expect(res.body.message).toMatch(/Too many calls/);
  });
});

describe('search, views, my listings, status', () => {
  it('query string filters: bhk, price range, sort, total', async () => {
    const broker = await login(app);
    const city = `ApiCity ${randomUUID().slice(0, 8)}`;
    const body = listingBody(city);
    await http()
      .post('/v1/listings')
      .set(broker.auth)
      .send({ ...body, bhk: 2, price: 9_000_000 })
      .expect(201);
    const three = (await http().post('/v1/listings').set(broker.auth).send(body).expect(201))
      .body as ListingDetail;

    const res = await http()
      .get('/v1/listings')
      .query({ city, bhk: '3,4', minPrice: 10_000_000, sort: 'price_asc' })
      .set(broker.auth)
      .expect(200);
    expect(res.body).toMatchObject({ total: 1, items: [{ id: three.id }] });

    await http()
      .get('/v1/listings')
      .query({ minPrice: 5, maxPrice: 1 })
      .set(broker.auth)
      .expect(400);
  });

  it('doosra user detail khole → views +1; chat → leads +1; /me/listings mein dikhe', async () => {
    const [broker, buyer] = [await login(app), await login(app)];
    const listing = await postListing(broker);

    await http().get(`/v1/listings/${listing.id}`).set(buyer.auth).expect(200);
    await http().get(`/v1/listings/${listing.id}`).set(broker.auth).expect(200); // apna view count nahi
    await http()
      .post('/v1/conversations')
      .set(buyer.auth)
      .send({ listingId: listing.id })
      .expect(201);

    const mine = await http().get('/v1/me/listings').set(broker.auth).expect(200);
    expect(mine.body).toEqual([
      expect.objectContaining({ id: listing.id, viewsCount: 1, leadsCount: 1 }),
    ]);
  });

  it('status: apni listing sold/active; doosre ki 403; sale ko rented 400', async () => {
    const [broker, other] = [await login(app), await login(app)];
    const listing = await postListing(broker);
    const url = `/v1/listings/${listing.id}/status`;

    await http().patch(url).set(other.auth).send({ status: 'sold' }).expect(403);
    await http().patch(url).set(broker.auth).send({ status: 'rented' }).expect(400);
    await http().patch(url).set(broker.auth).send({ status: 'removed' }).expect(400);
    const sold = await http().patch(url).set(broker.auth).send({ status: 'sold' }).expect(200);
    expect(sold.body.status).toBe('sold');
    await http()
      .patch(`/v1/listings/${randomUUID()}/status`)
      .set(broker.auth)
      .send({ status: 'sold' })
      .expect(404);
  });

  it('PUT edit: apni listing badlo (photo ke saath); doosre ki 403, galat data 400', async () => {
    const broker = await login(app);
    const other = await login(app);
    const listing = await postListing(broker);
    const url = `/v1/listings/${listing.id}`;
    const city = listing.city;
    const photo = await http()
      .post('/v1/media')
      .set(broker.auth)
      .attach('file', TINY_PNG, 'new.png')
      .expect(201);

    const edited = await http()
      .put(url)
      .set(broker.auth)
      .send({ ...listingBody(city, [{ url: photo.body.url }]), price: 17_500_000 })
      .expect(200);
    expect(edited.body).toMatchObject({ id: listing.id, price: 17_500_000, photoCount: 1 });

    await http().put(url).set(other.auth).send(listingBody(city)).expect(403);
    await http()
      .put(url)
      .set(broker.auth)
      .send({ ...listingBody(city), price: -1 })
      .expect(400);
    await http()
      .put(`/v1/listings/${randomUUID()}`)
      .set(broker.auth)
      .send(listingBody(city))
      .expect(404);
  });

  it('/me role aur company deta hai', async () => {
    const user = await login(app);
    await http()
      .patch('/v1/me')
      .set(user.auth)
      .send({ name: 'Ramesh', role: 'broker', companyName: 'Kumar Realty' })
      .expect(200);
    const me = await http().get('/v1/me').set(user.auth).expect(200);
    expect(me.body).toMatchObject({ name: 'Ramesh', role: 'broker', companyName: 'Kumar Realty' });
  });
});

describe('multi-select (naya format)', () => {
  it('Sale + Rent (alag price) + Shop + Office: dono category mein, rent search mein rent ki price', async () => {
    const broker = await login(app);
    const city = `ApiCity ${randomUUID().slice(0, 8)}`;
    const rest: Partial<ReturnType<typeof listingBody>> = { ...listingBody(city) };
    for (const legacy of ['listingType', 'propertyType', 'price', 'bhk'] as const)
      delete rest[legacy];
    const body = {
      ...(rest as Omit<CreateListingInput, 'offers' | 'propertyTypes'>),
      offers: [
        { listingType: 'sale', price: 30_000_000 },
        { listingType: 'rent', price: 120_000, securityDeposit: 360_000 },
      ],
      propertyTypes: ['shop', 'office'],
    } satisfies CreateListingInput;
    const created = await http().post('/v1/listings').set(broker.auth).send(body).expect(201);
    expect(created.body).toMatchObject({
      listingType: 'sale',
      price: 30_000_000,
      propertyTypes: ['shop', 'office'],
    });
    expect(created.body.offers).toHaveLength(2);

    const rent = await http()
      .get('/v1/listings')
      .set(broker.auth)
      .query({ city, listingTypes: 'rent', propertyTypes: 'office' })
      .expect(200);
    expect((rent.body as ListingsPage).items[0]).toMatchObject({
      listingType: 'rent',
      price: 120_000,
    });

    // Sale + Resale ek saath nahi
    await http()
      .post('/v1/listings')
      .set(broker.auth)
      .send({
        ...body,
        offers: [
          { listingType: 'sale', price: 1 },
          { listingType: 'resale', price: 2 },
        ],
      })
      .expect(400);
  });
});
