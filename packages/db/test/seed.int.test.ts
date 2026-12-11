import { listListingsQuerySchema } from '@yes-broker/schemas';
import { afterAll, beforeAll, describe, expect, it, inject } from 'vitest';
import {
  createDb,
  createListing,
  getListing,
  listListings,
  upsertUserByPhone,
  type Database,
} from '../src';
import { DEMO_LISTINGS, hideE2eListings, seedDemo } from '../src/seed/demo';
import { uniqueTestPhone } from '../src/testing';
import { createListingSchema } from '@yes-broker/schemas';

let db: Database;
beforeAll(() => {
  db = createDb(inject('databaseUrl'), { max: 5 });
});
afterAll(async () => {
  await db?.$client.end();
});

const feed = (q: Record<string, unknown>) => listListings(db, listListingsQuerySchema.parse(q));

describe('demo seed (pnpm db:seed)', () => {
  it('har category mein listings, photos tag se, alag-alag din; dobara chalao to duplicate nahi', async () => {
    const photos = {
      flat: ['/uploads/demo-flat-1.jpg', '/uploads/demo-flat-2.jpg'],
      shop: ['/uploads/demo-shop-1.jpg'],
    };
    const first = await seedDemo(db, photos);
    expect(first).toHaveLength(DEMO_LISTINGS.length);

    const second = await seedDemo(db, photos);
    const stillLive = await Promise.all(first.map((id) => getListing(db, id)));
    expect(stillLive.every((l) => l?.status === 'removed')).toBe(true);

    const live = await Promise.all(second.map((id) => getListing(db, id)));
    const shop = live.find((l) => l!.propertyTypes.includes('shop'))!;
    expect(shop.coverPhoto?.url).toBe('/uploads/demo-shop-1.jpg');
    // villa ki apni photo nahi → baaki mein se
    expect(live.find((l) => l!.propertyTypes.includes('villa'))!.photoCount).toBeGreaterThan(0);
    expect(new Set(live.map((l) => l!.createdAt.slice(0, 10))).size).toBeGreaterThan(5);

    for (const category of ['buy', 'rent', 'plot', 'commercial', 'pg'] as const) {
      const ids = (await feed({ category, limit: 50 })).items.map((l) => l.id);
      expect(
        ids.some((id) => second.includes(id)),
        category,
      ).toBe(true);
    }
  });

  it('--hide-e2e: sirf title mein "E2E" wali listings hatti hain', async () => {
    const u = await upsertUserByPhone(db, uniqueTestPhone());
    const base = DEMO_LISTINGS[0]!.input;
    const e2e = await createListing(
      db,
      u.id,
      createListingSchema.parse({ ...base, title: '3 BHK Flat E2Eabc123' }),
    );
    const real = await createListing(
      db,
      u.id,
      createListingSchema.parse({ ...base, title: '3 BHK Flat by a real user' }),
    );
    expect(await hideE2eListings(db)).toBeGreaterThanOrEqual(1);
    expect((await getListing(db, e2e.id))!.status).toBe('removed');
    expect((await getListing(db, real.id))!.status).toBe('active');
  });
});
