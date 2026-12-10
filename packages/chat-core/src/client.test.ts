import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatClient } from './client';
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

  it('server error (internal) pe bhi retry', async () => {
    transport.behaviours = ['internal'];
    client.sendText(C1, 'hello');
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(messagesOf()).toMatchObject([{ seq: 1 }]);
  });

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
