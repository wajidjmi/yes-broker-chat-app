import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  conversationMembers,
  conversations,
  createDb,
  listings,
  messages,
  runMigrations,
  sql,
  users,
  type Database,
  type NewListing,
} from '../src';
import { uniqueTestPhone } from '../src/testing';

let db: Database;

beforeAll(() => {
  db = createDb(inject('databaseUrl'));
});

afterAll(async () => {
  await db?.$client.end();
});

const createUser = async () => {
  const [user] = await db
    .insert(users)
    .values({ phone: uniqueTestPhone(), role: 'broker' })
    .returning();
  return user!;
};

const listingAt = (postedBy: string, lat: number, lng: number): NewListing => ({
  postedBy,
  listingType: 'sale',
  propertyType: 'flat',
  title: '3BHK flat test listing',
  bhk: 3,
  areaValue: 1500,
  areaUnit: 'sqft',
  areaKind: 'super_built_up',
  areaSqft: 1500,
  price: 15_000_000,
  pricePerSqft: 10_000,
  location: { x: lng, y: lat },
  address: 'Test address',
  locality: 'Sector 45',
  city: 'Gurugram',
  pincode: '122003',
});

describe('migrations', () => {
  it('PostGIS extension enable hai', async () => {
    const { rows } = await db.execute<{ v: string }>(sql`select postgis_version() as v`);
    expect(rows[0]?.v).toBeTruthy();
  });

  it('dobara chalane pe kuch nahi tootta (idempotent)', async () => {
    await expect(runMigrations(db)).resolves.toBeUndefined();
  });
});

describe('listings geo search', () => {
  it('"near me" — 5 km ke andar wali listing milti hai, door wali nahi', async () => {
    const broker = await createUser();
    const [near] = await db
      .insert(listings)
      .values(listingAt(broker.id, 28.4421, 77.0636))
      .returning();
    const [far] = await db
      .insert(listings)
      .values(listingAt(broker.id, 19.076, 72.8777))
      .returning(); // Mumbai

    const me = { lat: 28.4595, lng: 77.0266 }; // Gurugram, ~4 km door
    const found = await db
      .select({ id: listings.id })
      .from(listings)
      .where(
        sql`ST_DWithin(${listings.location}::geography, ST_SetSRID(ST_MakePoint(${me.lng}, ${me.lat}), 4326)::geography, 5000)`,
      );

    const ids = found.map((r) => r.id);
    expect(ids).toContain(near!.id);
    expect(ids).not.toContain(far!.id);
  });

  it('location lat/lng sahi wapas aata hai', async () => {
    const broker = await createUser();
    const [row] = await db
      .insert(listings)
      .values(listingAt(broker.id, 28.4421, 77.0636))
      .returning();
    expect(row!.location).toEqual({ x: 77.0636, y: 28.4421 });
  });
});

describe('chat constraints', () => {
  const setupConversation = async () => {
    const [a, b] = [await createUser(), await createUser()];
    const [conv] = await db
      .insert(conversations)
      .values({ directKey: [a.id, b.id].sort().join(':') })
      .returning();
    await db.insert(conversationMembers).values([
      { conversationId: conv!.id, userId: a.id },
      { conversationId: conv!.id, userId: b.id },
    ]);
    return { a, b, conv: conv! };
  };

  it('same clientMsgId dobara aaye (retry) to duplicate message nahi banta', async () => {
    const { a, conv } = await setupConversation();
    const clientMsgId = randomUUID();
    const msg = {
      conversationId: conv.id,
      senderId: a.id,
      clientMsgId,
      type: 'text' as const,
      body: 'hi',
    };

    await db.insert(messages).values({ ...msg, seq: 1 });
    const retry = await db
      .insert(messages)
      .values({ ...msg, seq: 2 })
      .onConflictDoNothing({ target: [messages.senderId, messages.clientMsgId] })
      .returning();

    expect(retry).toHaveLength(0);
    const stored = await db
      .select()
      .from(messages)
      .where(and(eq(messages.senderId, a.id), eq(messages.clientMsgId, clientMsgId)));
    expect(stored).toHaveLength(1);
  });

  it('ek conversation mein same seq do baar nahi ho sakta', async () => {
    const { a, conv } = await setupConversation();
    const msg = {
      conversationId: conv.id,
      senderId: a.id,
      type: 'text' as const,
      body: 'x',
      seq: 1,
    };
    await db.insert(messages).values({ ...msg, clientMsgId: randomUUID() });
    await expect(
      db.insert(messages).values({ ...msg, clientMsgId: randomUUID() }),
    ).rejects.toThrow();
  });

  it('same do users ki duplicate direct chat nahi banti', async () => {
    const { conv } = await setupConversation();
    await expect(db.insert(conversations).values({ directKey: conv.directKey })).rejects.toThrow();
  });
});
