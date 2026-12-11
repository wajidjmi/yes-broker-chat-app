import { randomUUID } from 'node:crypto';
import type { SendMessage } from '@yes-broker/schemas';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  appendMessage,
  createDb,
  getOrCreateDirectConversation,
  getPeerIds,
  listConversations,
  listMessages,
  markReceipt,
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

const newUser = () => upsertUserByPhone(db, uniqueTestPhone());

async function setupChat() {
  const [a, b] = [await newUser(), await newUser()];
  const conv = await getOrCreateDirectConversation(db, { userA: a.id, userB: b.id });
  return { a, b, conv };
}

const text = (conversationId: string, body = 'hello', clientMsgId = randomUUID()): SendMessage => ({
  type: 'text',
  conversationId,
  clientMsgId,
  body,
});

describe('upsertUserByPhone', () => {
  it('same number pe same user deta hai', async () => {
    const phone = uniqueTestPhone();
    const first = await upsertUserByPhone(db, phone);
    const second = await upsertUserByPhone(db, phone);
    expect(second.id).toBe(first.id);
  });
});

describe('getOrCreateDirectConversation', () => {
  it('A→B aur B→A dono se ek hi chat milti hai', async () => {
    const { a, b, conv } = await setupChat();
    const again = await getOrCreateDirectConversation(db, { userA: b.id, userB: a.id });
    expect(again.id).toBe(conv.id);
  });

  it('dono taraf se ek saath chat shuru karne pe bhi ek hi banti hai', async () => {
    const [a, b] = [await newUser(), await newUser()];
    const [x, y] = await Promise.all([
      getOrCreateDirectConversation(db, { userA: a.id, userB: b.id }),
      getOrCreateDirectConversation(db, { userA: b.id, userB: a.id }),
    ]);
    expect(x.id).toBe(y.id);
  });

  it('khud se chat nahi ho sakti', async () => {
    const a = await newUser();
    await expect(getOrCreateDirectConversation(db, { userA: a.id, userB: a.id })).rejects.toThrow();
  });
});

describe('appendMessage', () => {
  it('seq 1, 2, 3... order mein deta hai', async () => {
    const { a, b, conv } = await setupChat();
    const m1 = await appendMessage(db, a.id, text(conv.id, 'one'));
    const m2 = await appendMessage(db, b.id, text(conv.id, 'two'));
    const m3 = await appendMessage(db, a.id, text(conv.id, 'three'));
    expect([m1, m2, m3].map((m) => m.message.seq)).toEqual([1, 2, 3]);
  });

  it('photo message: link + size payload mein, caption body mein', async () => {
    const { a, conv } = await setupChat();
    const { message } = await appendMessage(db, a.id, {
      type: 'image',
      conversationId: conv.id,
      clientMsgId: randomUUID(),
      mediaUrl: '/uploads/a.jpg',
      width: 800,
      height: 600,
      caption: 'Lobby',
    });
    expect(message).toMatchObject({
      type: 'image',
      body: 'Lobby',
      payload: { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 },
    });
  });

  it('20 messages ek saath aayein to bhi seq mein koi gap ya duplicate nahi', async () => {
    const { a, b, conv } = await setupChat();
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        appendMessage(db, i % 2 ? a.id : b.id, text(conv.id, `m${i}`)),
      ),
    );
    const seqs = results.map((r) => r.message.seq).sort((x, y) => x - y);
    expect(seqs).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('retry (same clientMsgId) pe duplicate nahi banta, same message wapas milta hai', async () => {
    const { a, conv } = await setupChat();
    const input = text(conv.id);
    const first = await appendMessage(db, a.id, input);
    const retry = await appendMessage(db, a.id, input);
    expect(retry.duplicate).toBe(true);
    expect(retry.message).toEqual(first.message);
    expect(await listMessages(db, conv.id, { limit: 50 })).toHaveLength(1);
  });

  it('ek saath aaye retries mein bhi ek hi message aur seq mein gap nahi', async () => {
    const { a, conv } = await setupChat();
    const input = text(conv.id);
    const results = await Promise.all([1, 2, 3].map(() => appendMessage(db, a.id, input)));
    expect(results.filter((r) => !r.duplicate)).toHaveLength(1);
    const next = await appendMessage(db, a.id, text(conv.id));
    expect(next.message.seq).toBe(2);
  });

  it('image ka data payload mein jaata hai', async () => {
    const { a, conv } = await setupChat();
    const { message } = await appendMessage(db, a.id, {
      type: 'image',
      conversationId: conv.id,
      clientMsgId: randomUUID(),
      mediaUrl: '/uploads/a.jpg',
      width: 800,
      height: 600,
      caption: 'Front view',
    });
    expect(message).toMatchObject({
      type: 'image',
      body: 'Front view',
      payload: { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 },
    });
  });
});

describe('markReceipt', () => {
  it('read ka matlab delivered bhi, aur seq peeche nahi jaata', async () => {
    const { a, b, conv } = await setupChat();
    for (let i = 0; i < 3; i++) await appendMessage(db, a.id, text(conv.id));

    const read = await markReceipt(db, {
      conversationId: conv.id,
      userId: b.id,
      seq: 2,
      kind: 'read',
    });
    expect(read).toMatchObject({ lastDeliveredSeq: 2, lastReadSeq: 2 });

    const older = await markReceipt(db, {
      conversationId: conv.id,
      userId: b.id,
      seq: 1,
      kind: 'delivered',
    });
    expect(older).toMatchObject({ lastDeliveredSeq: 2, lastReadSeq: 2 });
  });

  it('last_seq se aage ka seq cap ho jaata hai', async () => {
    const { a, b, conv } = await setupChat();
    await appendMessage(db, a.id, text(conv.id));
    const r = await markReceipt(db, {
      conversationId: conv.id,
      userId: b.id,
      seq: 999,
      kind: 'read',
    });
    expect(r).toMatchObject({ lastReadSeq: 1 });
  });

  it('non-member ke liye kuch update nahi hota', async () => {
    const { conv } = await setupChat();
    const outsider = await newUser();
    const r = await markReceipt(db, {
      conversationId: conv.id,
      userId: outsider.id,
      seq: 1,
      kind: 'read',
    });
    expect(r).toBeUndefined();
  });
});

describe('listMessages', () => {
  it('latest page, afterSeq (sync) aur beforeSeq (purane) sahi order mein', async () => {
    const { a, conv } = await setupChat();
    for (let i = 1; i <= 5; i++) await appendMessage(db, a.id, text(conv.id, `m${i}`));

    const latest = await listMessages(db, conv.id, { limit: 2 });
    expect(latest.map((m) => m.seq)).toEqual([4, 5]);

    const after = await listMessages(db, conv.id, { afterSeq: 2, limit: 50 });
    expect(after.map((m) => m.seq)).toEqual([3, 4, 5]);

    const before = await listMessages(db, conv.id, { beforeSeq: 4, limit: 2 });
    expect(before.map((m) => m.seq)).toEqual([2, 3]);
  });
});

describe('listConversations', () => {
  it('last message, unread count aur peer ka naam deta hai; latest chat upar', async () => {
    const { a, b, conv } = await setupChat();
    const c = await newUser();
    const older = await getOrCreateDirectConversation(db, { userA: b.id, userB: c.id });
    await appendMessage(db, c.id, text(older.id, 'purani chat'));
    await appendMessage(db, a.id, text(conv.id, 'pehla'));
    await appendMessage(db, a.id, text(conv.id, 'doosra'));

    const list = await listConversations(db, b.id);
    expect(list.map((x) => x.id)).toEqual([conv.id, older.id]);
    expect(list[0]).toMatchObject({
      lastSeq: 2,
      unreadCount: 2,
      lastMessage: { body: 'doosra', senderId: a.id },
      // Number se bani chat (listing nahi) — number dikhta hai
      peers: [{ id: a.id, phone: a.phone, lastReadSeq: 2 }],
    });

    // Sender ke liye apne messages unread nahi
    expect((await listConversations(db, a.id))[0]?.unreadCount).toBe(0);
  });

  it('getPeerIds — jin logon se chat hai sirf wahi', async () => {
    const { a, b } = await setupChat();
    await newUser();
    expect(await getPeerIds(db, a.id)).toEqual([b.id]);
  });
});
