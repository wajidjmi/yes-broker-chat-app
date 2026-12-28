import type { NestExpressApplication } from '@nestjs/platform-express';
import { uniqueTestPhone } from '@yes-broker/db/testing';
import type { ConversationSummary, ListingDetail } from '@yes-broker/schemas';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV_OTP } from '../src/auth/otp.provider';
import { createTestApp, login } from './helpers';

let app: NestExpressApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

describe('rate limits', () => {
  it('ek number pe 5 OTP / 15 min — chhata 429 (number ka format badal ke bhi nahi bachta)', async () => {
    const phone = uniqueTestPhone(); // "+91…"
    const formats = [phone, phone.slice(3), `0${phone.slice(3)}`, phone, phone.slice(3)];
    for (const p of formats)
      await http().post('/v1/auth/otp/request').send({ phone: p }).expect(200);

    const res = await http().post('/v1/auth/otp/request').send({ phone }).expect(429);
    expect(res.body.message).toMatch(
      /^Too many OTP requests for this number\. Please try again in/,
    );
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    // Doosra number chalta rehta hai
    await http().post('/v1/auth/otp/request').send({ phone: uniqueTestPhone() }).expect(200);
  });

  it('OTP guess karna: 10 galat ke baad sahi OTP bhi 429 (brute force band)', async () => {
    const phone = uniqueTestPhone();
    for (let i = 0; i < 10; i++) {
      await http().post('/v1/auth/otp/verify').send({ phone, otp: '000000' }).expect(401);
    }
    await http().post('/v1/auth/otp/verify').send({ phone, otp: DEV_OTP }).expect(429);
  });
});

describe('number masking in chat', () => {
  const listingBody = {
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
      city: `SecCity ${randomUUID().slice(0, 8)}`,
      pincode: '122003',
    },
  };

  it('listing se chat: dono taraf ek doosre ka number nahi jaata', async () => {
    const poster = await login(app);
    const buyer = await login(app);
    const listing = (
      await http().post('/v1/listings').set(poster.auth).send(listingBody).expect(201)
    ).body as ListingDetail;

    const started = (
      await http()
        .post('/v1/conversations')
        .set(buyer.auth)
        .send({ listingId: listing.id })
        .expect(201)
    ).body as ConversationSummary;
    expect(started.peers[0]).toMatchObject({ id: poster.user.id, phone: null });

    const posterChats = (await http().get('/v1/conversations').set(poster.auth).expect(200))
      .body as ConversationSummary[];
    expect(posterChats.find((c) => c.id === started.id)?.peers[0]).toMatchObject({
      id: buyer.user.id,
      phone: null,
    });
    const everything = JSON.stringify([started, posterChats]);
    expect(everything).not.toContain(poster.user.phone);
    expect(everything).not.toContain(buyer.user.phone);
  });

  it('number se chat: number pehle se pata hai, isliye dikhta hai', async () => {
    const a = await login(app);
    const b = await login(app);
    const res = await http()
      .post('/v1/conversations')
      .set(a.auth)
      .send({ phone: b.user.phone })
      .expect(201);
    expect((res.body as ConversationSummary).peers[0]?.phone).toBe(b.user.phone);
  });

  it('number aur listing ek saath nahi (kisi aur ki listing chat se nahi judti)', async () => {
    const a = await login(app);
    const res = await http()
      .post('/v1/conversations')
      .set(a.auth)
      .send({ phone: uniqueTestPhone(), listingId: randomUUID() })
      .expect(400);
    expect(res.body.issues[0].path).toBe('listingId');
  });
});

describe('hardening', () => {
  it('security headers, aur server ka naam (X-Powered-By) nahi', async () => {
    const res = await http().get('/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('kachra feed cursor = pehla page, 500 nahi', async () => {
    const me = await login(app);
    const bad = Buffer.from(JSON.stringify({ s: 'price_asc', v: 1.5, id: 'not-a-uuid' })).toString(
      'base64url',
    );
    await http()
      .get('/v1/listings')
      .query({ sort: 'price_asc', cursor: bad })
      .set(me.auth)
      .expect(200);
  });
});
