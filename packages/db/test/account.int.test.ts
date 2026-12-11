import { randomUUID } from 'node:crypto';
import { createListingSchema, upgradeLegacyListingInput } from '@yes-broker/schemas';
import { afterAll, beforeAll, describe, expect, it, inject } from 'vitest';
import {
  appendMessage,
  createDb,
  createListing,
  createReport,
  deleteAccount,
  findDeletedUserIds,
  getListing,
  getOrCreateDirectConversation,
  isActiveUser,
  listConversations,
  listOpenReports,
  savePushToken,
  pushTokensFor,
  updateUserProfile,
  upsertUserByPhone,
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

const newUser = async (name: string) => {
  const u = await upsertUserByPhone(db, uniqueTestPhone());
  return (await updateUserProfile(db, u.id, { name, role: 'broker' }))!;
};

const listingInput = (photos: { url: string }[]) =>
  createListingSchema.parse(
    upgradeLegacyListingInput({
      listingType: 'rent',
      propertyType: 'flat',
      title: '2 BHK Flat for rent',
      bhk: 2,
      area: { value: 1100, unit: 'sqft', kind: 'carpet' },
      price: 30_000,
      location: {
        lat: 28.44,
        lng: 77.06,
        address: 'Sector 45',
        locality: 'Sector 45',
        city: `AccCity ${randomUUID().slice(0, 8)}`,
        pincode: '122003',
      },
      photos,
    }),
  );

describe('deleteAccount', () => {
  it('listings + tokens hate, number / naam mite, chat history rahe ("deleted"), usi number se naya account', async () => {
    const owner = await newUser('Owner');
    const buyer = await newUser('Buyer');
    const own = `/uploads/${randomUUID()}.jpg`;
    const shared = `/uploads/${randomUUID()}.jpg`;
    const listing = await createListing(
      db,
      owner.id,
      listingInput([{ url: own }, { url: shared }]),
    );
    // Wahi "shared" photo buyer ne chat mein bheji — woh file nahi mitni chahiye
    const chat = await getOrCreateDirectConversation(db, {
      userA: buyer.id,
      userB: owner.id,
      listingId: listing.id,
    });
    await appendMessage(db, owner.id, {
      type: 'text',
      conversationId: chat.id,
      clientMsgId: randomUUID(),
      body: 'Flat available hai',
    });
    await appendMessage(db, buyer.id, {
      type: 'image',
      conversationId: chat.id,
      clientMsgId: randomUUID(),
      mediaUrl: shared,
      width: 800,
      height: 600,
    });
    await savePushToken(db, owner.id, `ExponentPushToken[${randomUUID()}]`, 'android');

    const { photoUrls } = await deleteAccount(db, owner.id);

    expect(photoUrls).toEqual([own]);
    expect(await getListing(db, listing.id)).toBeUndefined();
    expect(await pushTokensFor(db, [owner.id])).toEqual([]);
    expect(await isActiveUser(db, owner.id)).toBe(false);
    expect(await findDeletedUserIds(db, [owner.id, buyer.id])).toEqual([owner.id]);

    // Buyer ki chat bachi: messages + "deleted" peer, na naam na number
    const [conv] = (await listConversations(db, buyer.id)).filter((c) => c.id === chat.id);
    expect(conv?.lastSeq).toBe(2);
    expect(conv?.peers[0]).toMatchObject({ id: owner.id, name: null, phone: null, deleted: true });

    // Usi number se login = naya, khaali account
    const again = await upsertUserByPhone(db, owner.phone);
    expect(again.id).not.toBe(owner.id);
    expect(await isActiveUser(db, again.id)).toBe(true);
  });

  it('listing delete hone ke baad bhi listing wali chat mein number nahi dikhta', async () => {
    const owner = await newUser('Owner 2');
    const buyer = await newUser('Buyer 2');
    const listing = await createListing(db, owner.id, listingInput([]));
    const chat = await getOrCreateDirectConversation(db, {
      userA: buyer.id,
      userB: owner.id,
      listingId: listing.id,
    });
    await deleteAccount(db, buyer.id);
    const [conv] = (await listConversations(db, owner.id)).filter((c) => c.id === chat.id);
    expect(conv?.peers[0]?.phone).toBeNull();
  });
});

describe('reports', () => {
  it('save hoti hai; same cheez 24 ghante mein dobara = duplicate (nayi row nahi)', async () => {
    const poster = await newUser('Poster');
    const reporter = await newUser('Reporter');
    const listing = await createListing(db, poster.id, listingInput([]));
    const input = {
      reporterId: reporter.id,
      target: 'listing' as const,
      listingId: listing.id,
      reportedUserId: poster.id,
      reason: 'fake' as const,
      details: '  Photos are from another project  ',
    };

    const first = await createReport(db, input);
    const second = await createReport(db, { ...input, reason: 'wrong_details' });
    expect(first.duplicate).toBe(false);
    expect(second).toEqual({ id: first.id, duplicate: true });

    const open = (await listOpenReports(db)).find((r) => r.id === first.id);
    expect(open).toMatchObject({
      reason: 'fake',
      details: 'Photos are from another project',
      status: 'open',
      reportedUserId: poster.id,
    });
  });
});
