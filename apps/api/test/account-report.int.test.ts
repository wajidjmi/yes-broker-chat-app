import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ConversationSummary, ListingDetail, MyListing } from '@yes-broker/schemas';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENV } from '../src/config/config.module';
import type { Env } from '../src/config/env';
import { createTestApp, login, TINY_PNG, type TestUser } from './helpers';

let app: NestExpressApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

const listingBody = (photos: { url: string }[] = []) => ({
  listingType: 'rent' as const,
  propertyType: 'flat' as const,
  title: '2 BHK Flat for rent',
  bhk: 2,
  area: { value: 1100, unit: 'sqft' as const, kind: 'carpet' as const },
  price: 30_000,
  location: {
    lat: 28.44,
    lng: 77.06,
    address: 'Sector 45',
    locality: 'Sector 45',
    city: `RepCity ${randomUUID().slice(0, 8)}`,
    pincode: '122003',
  },
  photos,
});

async function postListing(user: TestUser, photos: { url: string }[] = []) {
  const res = await http()
    .post('/v1/listings')
    .set(user.auth)
    .send(listingBody(photos))
    .expect(201);
  return res.body as ListingDetail;
}

async function upload(user: TestUser) {
  const res = await http()
    .post('/v1/media')
    .set(user.auth)
    .attach('file', TINY_PNG, 'a.png')
    .expect(201);
  return (res.body as { url: string }).url;
}

describe('views', () => {
  it('ek user baar-baar detail khole = 1 view (aaj ka)', async () => {
    const owner = await login(app);
    const buyer = await login(app);
    const listing = await postListing(owner);
    for (let i = 0; i < 3; i++)
      await http().get(`/v1/listings/${listing.id}`).set(buyer.auth).expect(200);
    await http().get(`/v1/listings/${listing.id}`).set(owner.auth).expect(200);

    const mine = (await http().get('/v1/me/listings').set(owner.auth).expect(200))
      .body as MyListing[];
    expect(mine.find((l) => l.id === listing.id)?.viewsCount).toBe(1);
  });
});

describe('reports', () => {
  it('listing report: 201 + message; apni listing nahi; galat reason pe field error', async () => {
    const owner = await login(app);
    const buyer = await login(app);
    const listing = await postListing(owner);

    const res = await http()
      .post('/v1/reports')
      .set(buyer.auth)
      .send({ target: 'listing', listingId: listing.id, reason: 'fake' })
      .expect(201);
    expect(res.body.message).toMatch(/^Thanks for letting us know/);
    // Dobara dabaya — wahi jawab (duplicate chup-chaap)
    await http()
      .post('/v1/reports')
      .set(buyer.auth)
      .send({ target: 'listing', listingId: listing.id, reason: 'fake' })
      .expect(201);

    await http()
      .post('/v1/reports')
      .set(owner.auth)
      .send({ target: 'listing', listingId: listing.id, reason: 'fake' })
      .expect(400);
    const bad = await http()
      .post('/v1/reports')
      .set(buyer.auth)
      .send({ target: 'listing', listingId: listing.id, reason: 'other', details: 'bad' })
      .expect(400);
    expect(bad.body.issues[0].path).toBe('details');
  });

  it('user report sirf apni chat se (doosre ki chat = 403)', async () => {
    const a = await login(app);
    const b = await login(app);
    const stranger = await login(app);
    const chat = (
      await http().post('/v1/conversations').set(a.auth).send({ phone: b.user.phone }).expect(201)
    ).body as ConversationSummary;

    await http()
      .post('/v1/reports')
      .set(a.auth)
      .send({ target: 'user', conversationId: chat.id, reason: 'spam' })
      .expect(201);
    await http()
      .post('/v1/reports')
      .set(stranger.auth)
      .send({ target: 'user', conversationId: chat.id, reason: 'spam' })
      .expect(403);
  });
});

describe('DELETE /v1/me (account delete)', () => {
  it('listings + photo files hatate hain, token turant 401, chat mein "deleted", usi number se naya account', async () => {
    const owner = await login(app);
    const buyer = await login(app);
    const photo = await upload(owner);
    const listing = await postListing(owner, [{ url: photo }]);
    const chat = (
      await http()
        .post('/v1/conversations')
        .set(buyer.auth)
        .send({ listingId: listing.id })
        .expect(201)
    ).body as ConversationSummary;
    const file = path.join(path.resolve(app.get<Env>(ENV).UPLOAD_DIR), path.basename(photo));
    expect(existsSync(file)).toBe(true);

    await http().delete('/v1/me').set(owner.auth).expect(204);

    expect(existsSync(file)).toBe(false);
    await http().get('/v1/me').set(owner.auth).expect(401);
    await http().get(`/v1/listings/${listing.id}`).set(buyer.auth).expect(404);

    const buyerChats = (await http().get('/v1/conversations').set(buyer.auth).expect(200))
      .body as ConversationSummary[];
    expect(buyerChats.find((c) => c.id === chat.id)?.peers[0]).toMatchObject({
      name: null,
      phone: null,
      deleted: true,
    });

    const again = await login(app, owner.user.phone);
    expect(again.user.id).not.toBe(owner.user.id);
    expect((await http().get('/v1/me/listings').set(again.auth).expect(200)).body).toEqual([]);
  });
});
