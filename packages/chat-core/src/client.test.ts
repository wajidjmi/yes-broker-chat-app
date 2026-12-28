import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatClient } from './client';
import { MemoryOutboxStore } from './outbox-store';
import { tickStatus } from './messages';
import { conversation, FakeApi, FakeTransport, serverMessage } from './test-utils';

const ME = 'me';
const PEER = 'peer';
const C1 = 'c1';

let api: FakeApi;
let transport: FakeTransport;
let client: ChatClient;
let ids = 0;

const flush = () => vi.advanceTimersByTimeAsync(0);
const messagesOf = (id = C1) => client.getState().messages[id] ?? [];

beforeEach(async () => {
  vi.useFakeTimers();
  ids = 0;
  api = new FakeApi();
  api.conversations = [conversation(C1, PEER)];
  transport = new FakeTransport(ME);
  client = new ChatClient({
    userId: ME,
    api,
    transport,
    generateId: () => `id-${++ids}`,
    random: () => 1, // jitter fix, taaki delay predictable ho
    retryBaseMs: 1000,
  });
  client.start();
  transport.goOnline();
  await flush();
  await client.openConversation(C1);
});

afterEach(() => {
  client.stop();
  vi.useRealTimers();
});

describe('sending', () => {
  it('message turant dikhta hai (pending), ack ke baad seq milta hai', async () => {
    transport.goOffline();
    client.sendText(C1, '  Namaste  ');
    expect(messagesOf()).toMatchObject([{ body: 'Namaste', seq: null }]);

    transport.goOnline();
    await flush();
    expect(messagesOf()).toMatchObject([{ body: 'Namaste', seq: 1 }]);
  });

  it('khaali message nahi jaata', () => {
    client.sendText(C1, '   ');
    expect(messagesOf()).toEqual([]);
    expect(transport.sent).toEqual([]);
  });

  it('offline mein bheje 3 messages online aane pe usi order mein jaate hain', async () => {
    transport.goOffline();
    ['ek', 'do', 'teen'].forEach((t) => client.sendText(C1, t));
    expect(transport.sent).toEqual([]);

    transport.goOnline();
    await flush();
    expect(transport.sent.map((s) => (s.type === 'text' ? s.body : ''))).toEqual([
      'ek',
      'do',
      'teen',
    ]);
    expect(messagesOf().map((m) => m.seq)).toEqual([1, 2, 3]);
  });

  it('timeout pe backoff ke saath retry — same clientMsgId (server duplicate rok dega)', async () => {
    transport.behaviours = ['timeout', 'timeout'];
    client.sendText(C1, 'hello');
    await flush();
    expect(transport.sent).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(transport.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1); // 1s
    expect(transport.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2000); // 2s (exponential)
    expect(transport.sent).toHaveLength(3);

    expect(new Set(transport.sent.map((s) => s.clientMsgId)).size).toBe(1);
    expect(messagesOf()).toMatchObject([{ seq: 1 }]);
  });

  it.each(['internal', 'rate_limited'] as const)(
    'server ka "%s" pe message rehta hai, baad mein retry',
    async (code) => {
      transport.behaviours = [code];
      client.sendText(C1, 'hello');
      await flush();
      await vi.advanceTimersByTimeAsync(1000);
      expect(messagesOf()).toMatchObject([{ seq: 1 }]);
    },
  );

  it('forbidden pe failed mark, tap karke retry', async () => {
    transport.behaviours = ['forbidden'];
    client.sendText(C1, 'hello');
    await flush();
    const [failed] = messagesOf();
    expect(failed).toMatchObject({ failed: true, seq: null });
    expect(tickStatus(failed!, undefined)).toBe('failed');

    client.retry(C1, failed!.clientMsgId);
    await flush();
    expect(messagesOf()).toMatchObject([{ seq: 1 }]);
    expect(messagesOf()[0]?.failed).toBeFalsy();
  });

  it('photo: turant dikhti hai (payload ke saath), server ko link + size jaata hai', async () => {
    const image = { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 };
    client.sendImage(C1, image, '  Lobby  ');
    expect(messagesOf()).toMatchObject([
      { type: 'image', body: 'Lobby', payload: image, seq: null },
    ]);
    await flush();
    expect(transport.sent.at(-1)).toMatchObject({ type: 'image', ...image, caption: 'Lobby' });
    expect(messagesOf()).toMatchObject([{ type: 'image', seq: 1 }]);
  });

  it('failed photo bhi tap karke dobara jaati hai (same clientMsgId)', async () => {
    transport.behaviours = ['forbidden'];
    client.sendImage(C1, { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 });
    await flush();
    const [failed] = messagesOf();
    client.retry(C1, failed!.clientMsgId);
    await flush();
    expect(transport.sent.at(-1)).toMatchObject({
      type: 'image',
      clientMsgId: failed!.clientMsgId,
      mediaUrl: '/uploads/a.jpg',
    });
    expect(messagesOf()).toMatchObject([{ seq: 1 }]);
  });

  it('apna echo (message:new) aane pe duplicate nahi banta', async () => {
    client.sendText(C1, 'hello');
    await flush();
    const [mine] = messagesOf();
    transport.emit('message:new', { ...mine!, seq: 1 });
    expect(messagesOf()).toHaveLength(1);
  });
});

describe('receiving', () => {
  it('chat khuli hai to aate hi blue tick (read) bhejta hai', () => {
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    expect(messagesOf()).toHaveLength(1);
    expect(transport.receipts.at(-1)).toEqual({ conversationId: C1, seq: 1, kind: 'read' });
    expect(client.getState().conversations[0]?.unreadCount).toBe(0);
  });

  it('chat band hai to sirf delivered aur unread badhta hai', () => {
    client.closeConversation();
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    expect(transport.receipts.at(-1)).toEqual({ conversationId: C1, seq: 1, kind: 'delivered' });
    expect(client.getState().conversations[0]).toMatchObject({ unreadCount: 1, lastSeq: 1 });
  });

  it('app background mein ho to read nahi, delivered', () => {
    client.setAppActive(false);
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    expect(transport.receipts.at(-1)?.kind).toBe('delivered');
  });

  it('gap mila (1 ke baad 3) to beech wala API se laata hai', async () => {
    api.messages[C1] = [1, 2, 3].map((s) => serverMessage(C1, s, PEER));
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    transport.emit('message:new', serverMessage(C1, 3, PEER));
    await flush();
    expect(messagesOf().map((m) => m.seq)).toEqual([1, 2, 3]);
  });

  it('reconnect pe chhoote messages sync hote hain', async () => {
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    transport.goOffline();
    expect(client.getState().connection).toBe('connecting');

    api.messages[C1] = [1, 2, 3].map((s) => serverMessage(C1, s, PEER));
    transport.goOnline();
    await flush();

    expect(client.getState().connection).toBe('online');
    expect(api.calls.at(-1)).toEqual({ conversationId: C1, query: { afterSeq: 1, limit: 100 } });
    expect(messagesOf().map((m) => m.seq)).toEqual([1, 2, 3]);
  });

  it('nayi chat (list mein nahi) ka message aaye to list refresh', async () => {
    api.conversations = [conversation(C1, PEER), conversation('c2', 'other')];
    transport.emit('message:new', serverMessage('c2', 1, 'other'));
    await flush();
    expect(client.getState().conversations.map((c) => c.id)).toContain('c2');
  });

  it('receipt:update se ticks blue ho jaate hain', async () => {
    client.sendText(C1, 'hi');
    await flush();
    const [mine] = messagesOf();
    const conv = () => client.getState().conversations[0];
    expect(tickStatus(mine!, conv())).toBe('sent');

    transport.emit('receipt:update', {
      conversationId: C1,
      userId: PEER,
      lastDeliveredSeq: 1,
      lastReadSeq: 0,
    });
    expect(tickStatus(mine!, conv())).toBe('delivered');

    transport.emit('receipt:update', {
      conversationId: C1,
      userId: PEER,
      lastDeliveredSeq: 1,
      lastReadSeq: 1,
    });
    expect(tickStatus(mine!, conv())).toBe('read');
  });
});

describe('typing', () => {
  it('"typing..." 5 sec baad apne aap hat jaata hai', async () => {
    transport.emit('typing', { conversationId: C1, userId: PEER, isTyping: true });
    expect(client.getState().typing[C1]).toEqual([PEER]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(client.getState().typing[C1]).toEqual([]);
  });

  it('message aate hi typing hat jaata hai', () => {
    transport.emit('typing', { conversationId: C1, userId: PEER, isTyping: true });
    transport.emit('message:new', serverMessage(C1, 1, PEER));
    expect(client.getState().typing[C1]).toEqual([]);
  });

  it('har keystroke pe nahi — 3 sec mein ek hi typing event', () => {
    client.setTyping(C1, true);
    client.setTyping(C1, true);
    client.setTyping(C1, true);
    expect(transport.typing).toHaveLength(1);
  });
});

describe('history', () => {
  it('upar scroll pe purane messages (beforeSeq)', async () => {
    const all = Array.from({ length: 120 }, (_, i) => serverMessage('c9', i + 1, PEER));
    api.messages.c9 = all;
    await client.openConversation('c9');
    expect(messagesOf('c9')).toHaveLength(50);
    expect(client.getState().hasOlder.c9).toBe(true);

    await client.loadOlder('c9');
    expect(messagesOf('c9')[0]?.seq).toBe(21);
  });
});

describe('outbox app band hone pe bhi bachta hai (outboxStore)', () => {
  const C2 = 'c2';
  let store: MemoryOutboxStore;

  /** Nayi "app" — same store, naya ChatClient (jaise app kill karke dobara kholi) */
  const reopen = async (online: boolean) => {
    client.stop();
    transport = new FakeTransport(ME);
    client = new ChatClient({
      userId: ME,
      api,
      transport,
      generateId: () => `id-${++ids}`,
      random: () => 1,
      outboxStore: store,
    });
    client.start();
    if (online) transport.goOnline();
    await client.whenRestored();
    await flush();
  };

  beforeEach(async () => {
    store = new MemoryOutboxStore();
    api.conversations = [conversation(C1, PEER), conversation(C2, 'peer2')];
    await reopen(true);
  });

  it('pending message store mein, ack ke baad hat jaata hai', async () => {
    transport.goOffline();
    client.sendText(C1, 'Site visit kal?');
    await flush();
    expect(store.items).toMatchObject([
      { input: { body: 'Site visit kal?', clientMsgId: 'id-1' } },
    ]);

    transport.goOnline();
    await flush();
    expect(store.items).toEqual([]);
  });

  it('offline bheja, app band → dobara kholi: message 🕓 dikhta hai, online pe usi id se jaata hai', async () => {
    transport.goOffline();
    client.sendText(C1, 'Pehla');
    client.sendText(C2, 'Doosra');
    await flush();
    const sentAt = messagesOf(C1)[0]!.createdAt;

    await reopen(false);
    expect(messagesOf(C1)).toMatchObject([{ body: 'Pehla', seq: null, createdAt: sentAt }]);
    expect(messagesOf(C2)).toMatchObject([{ body: 'Doosra', seq: null }]);

    transport.goOnline();
    await flush();
    expect(transport.sent.map((m) => [m.clientMsgId, m.conversationId])).toEqual([
      ['id-1', C1],
      ['id-2', C2],
    ]);
    // Jo chat kholi nahi thi, uska message bhi ✓ ho jaata hai
    expect(messagesOf(C2)).toMatchObject([{ body: 'Doosra', seq: 1 }]);
    expect(store.items).toEqual([]);
  });

  it('restore ke baad chat kholo → server ki history bhi aati hai (pending ke upar)', async () => {
    api.messages[C1] = [serverMessage(C1, 1, PEER, { body: 'Hello' })];
    transport.goOffline();
    client.sendText(C1, 'Pending wala');
    await flush();

    await reopen(false);
    await client.openConversation(C1);
    expect(messagesOf(C1).map((m) => m.body)).toEqual(['Hello', 'Pending wala']);
  });

  it('server ne hamesha ke liye mana kiya (forbidden) → store se bhi hata', async () => {
    transport.behaviours = ['forbidden'];
    client.sendText(C1, 'Nope');
    await flush();
    expect(messagesOf(C1)[0]).toMatchObject({ failed: true });
    expect(store.items).toEqual([]);
  });

  it('storage kharab ho to bhi chat chalti hai (memory se)', async () => {
    store.load = () => Promise.reject(new Error('disk full'));
    await reopen(true);
    client.sendText(C1, 'Chal raha hai');
    await flush();
    expect(messagesOf(C1)).toMatchObject([{ body: 'Chal raha hai', seq: 1 }]);
  });
});
