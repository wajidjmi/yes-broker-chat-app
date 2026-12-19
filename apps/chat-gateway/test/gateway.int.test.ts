import { randomUUID } from 'node:crypto';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createAdapter } from '@socket.io/redis-adapter';
import { createTokenService, type RateLimiter } from '@yes-broker/auth';
import {
  createDb,
  deleteAccount,
  getOrCreateDirectConversation,
  pushTokensFor,
  savePushToken,
  updateUserProfile,
  upsertUserByPhone,
  type Database,
  type User,
} from '@yes-broker/db';
import { uniqueTestPhone } from '@yes-broker/db/testing';
import type { ClientToServerEvents, SendMessage, ServerToClientEvents } from '@yes-broker/schemas';
import { Redis } from 'ioredis';
import { io as connectClient, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, inject, it } from 'vitest';
import { RedisPresenceStore } from '../src/presence';
import type { PushMessage, PushSender } from '../src/push';
import { createChatServer, type ChatServer } from '../src/server';

/** Expo ki jagah — bheje gaye notifications yaad rakhta hai; "gone…" token = app uninstall */
class FakePush implements PushSender {
  sent: PushMessage[] = [];
  async send(messages: PushMessage[]) {
    this.sent.push(...messages);
    return { invalidTokens: messages.map((m) => m.to).filter((t) => t.includes('gone')) };
  }
}
const push = new FakePush();

/** Jo user is set mein hai uske messages "bahut tez" (limit khatam) */
const throttled = new Set<string>();
const rateLimiter: RateLimiter = {
  hit: async (key) => {
    const blocked = [...throttled].some((id) => key.endsWith(id));
    return { allowed: !blocked, count: blocked ? 999 : 1, retryAfterMs: 1000 };
  },
};

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const tokens = createTokenService('x'.repeat(32));
let db: Database;
const gateways: { http: HttpServer; chat: ChatServer; redis: Redis[]; port: number }[] = [];
const clients: Client[] = [];

/** Ek gateway server — production mein aise N servers load balancer ke peeche chalenge */
async function startGateway() {
  const pub = new Redis(inject('redisUrl'));
  const sub = pub.duplicate();
  const http = createServer();
  const chat = createChatServer(http, {
    db,
    tokens,
    presence: new RedisPresenceStore(pub),
    adapter: createAdapter(pub, sub),
    push,
    rateLimiter,
    logger: { info: () => {}, error: console.error },
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const gw = { http, chat, redis: [pub, sub], port: (http.address() as AddressInfo).port };
  gateways.push(gw);
  return gw;
}

beforeAll(async () => {
  db = createDb(inject('databaseUrl'), { max: 5 });
  await Promise.all([startGateway(), startGateway()]);
});

afterEach(() => {
  clients.splice(0).forEach((c) => c.disconnect());
});

afterAll(async () => {
  for (const gw of gateways) {
    await gw.chat.close();
    await Promise.all(gw.redis.map((r) => r.quit()));
  }
  await db?.$client.end();
});

async function connect(gatewayIndex: number, token: string): Promise<Client> {
  const client: Client = connectClient(`http://127.0.0.1:${gateways[gatewayIndex]!.port}`, {
    auth: { token },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('connect_error', reject);
  });
  return client;
}

async function newUser(): Promise<User & { token: string }> {
  const user = await upsertUserByPhone(db, uniqueTestPhone());
  return { ...user, token: await tokens.sign({ sub: user.id, phone: user.phone }) };
}

async function setupChat() {
  const [a, b] = [await newUser(), await newUser()];
  const conv = await getOrCreateDirectConversation(db, { userA: a.id, userB: b.id });
  return { a, b, conv };
}

/** Event aane ka wait (timeout ke saath) */
function next<E extends keyof ServerToClientEvents>(
  client: Client,
  event: E,
  timeoutMs = 3000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${String(event)} nahi aaya`)), timeoutMs);
    client.once(event, ((payload: Parameters<ServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    }) as never);
  });
}

/** Itni der mein event NAHI aana chahiye */
async function countEvents(client: Client, event: keyof ServerToClientEvents, ms = 400) {
  let count = 0;
  const handler = () => count++;
  client.on(event, handler as never);
  await new Promise((r) => setTimeout(r, ms));
  client.off(event, handler as never);
  return count;
}

const text = (
  conversationId: string,
  body = 'Namaste',
  clientMsgId = randomUUID(),
): SendMessage => ({
  type: 'text',
  conversationId,
  clientMsgId,
  body,
});

describe('auth', () => {
  it('galat token se connect nahi hota', async () => {
    await expect(connect(0, 'kachra')).rejects.toThrow('unauthorized');
  });
});

describe('message:send', () => {
  it('A (server 1) ka message B (server 2) tak real-time pahunchta hai', async () => {
    const { a, b, conv } = await setupChat();
    const [ca, cb] = [await connect(0, a.token), await connect(1, b.token)];

    const incoming = next(cb, 'message:new');
    const ack = await ca.emitWithAck('message:send', text(conv.id, 'Site visit kal 11 baje?'));

    expect(ack).toMatchObject({ ok: true, message: { seq: 1, senderId: a.id } });
    expect(await incoming).toMatchObject({ seq: 1, body: 'Site visit kal 11 baje?' });
  });

  it('A ke doosre device (web) pe bhi apna message aata hai', async () => {
    const { a, conv } = await setupChat();
    const [phone, web] = [await connect(0, a.token), await connect(1, a.token)];
    const onWeb = next(web, 'message:new');
    await phone.emitWithAck('message:send', text(conv.id));
    expect(await onWeb).toMatchObject({ senderId: a.id });
  });

  it('retry (same clientMsgId) pe same seq, aur B ko dobara nahi aata', async () => {
    const { a, b, conv } = await setupChat();
    const [ca, cb] = [await connect(0, a.token), await connect(1, b.token)];
    const input = text(conv.id);

    const first = await ca.emitWithAck('message:send', input);
    await next(cb, 'message:new');
    const counting = countEvents(cb, 'message:new');
    const retry = await ca.emitWithAck('message:send', input);

    expect(retry).toEqual(first);
    expect(await counting).toBe(0);
  });

  it('jo chat ka member nahi woh message nahi bhej sakta', async () => {
    const { conv } = await setupChat();
    const outsider = await newUser();
    const c = await connect(0, outsider.token);
    expect(await c.emitWithAck('message:send', text(conv.id))).toMatchObject({
      ok: false,
      code: 'forbidden',
    });
  });

  it('galat payload pe invalid', async () => {
    const { a, conv } = await setupChat();
    const c = await connect(0, a.token);
    const res = await c.emitWithAck('message:send', { ...text(conv.id), body: '' } as SendMessage);
    expect(res).toMatchObject({ ok: false, code: 'invalid' });
  });
});

describe('push notifications', () => {
  const waitFor = async (check: () => boolean | Promise<boolean>) => {
    for (let i = 0; i < 40 && !(await check()); i++) await new Promise((r) => setTimeout(r, 50));
  };

  it('B offline → B ke phone pe notification (naam + message); B online → nahi', async () => {
    const { a, b, conv } = await setupChat();
    await updateUserProfile(db, a.id, { name: 'Ramesh Broker' });
    const token = `ExponentPushToken[${randomUUID()}]`;
    await savePushToken(db, b.id, token, 'android');
    const ca = await connect(0, a.token);

    await ca.emitWithAck('message:send', text(conv.id, 'Rate kya hai?'));
    await waitFor(() => push.sent.some((m) => m.to === token));
    expect(push.sent.filter((m) => m.to === token)).toEqual([
      {
        to: token,
        title: 'Ramesh Broker',
        body: 'Rate kya hai?',
        data: { conversationId: conv.id },
      },
    ]);
    // Bhejne wale (A) ko apne message ki notification nahi
    expect(push.sent.some((m) => m.data.conversationId === conv.id && m.to !== token)).toBe(false);

    await connect(1, b.token);
    await ca.emitWithAck('message:send', text(conv.id, 'Hello?'));
    await new Promise((r) => setTimeout(r, 300));
    expect(push.sent.filter((m) => m.to === token)).toHaveLength(1);
  });

  it('app uninstall (DeviceNotRegistered) wala token DB se hat jaata hai', async () => {
    const { a, b, conv } = await setupChat();
    await savePushToken(db, b.id, `ExponentPushToken[gone-${randomUUID()}]`, 'ios');
    const ca = await connect(0, a.token);
    await ca.emitWithAck('message:send', text(conv.id));
    await waitFor(async () => (await pushTokensFor(db, [b.id])).length === 0);
    expect(await pushTokensFor(db, [b.id])).toEqual([]);
  });
});

describe('receipts aur typing', () => {
  it('B padhta hai to A ko blue tick (receipt:update) milta hai', async () => {
    const { a, b, conv } = await setupChat();
    const [ca, cb] = [await connect(0, a.token), await connect(1, b.token)];
    await ca.emitWithAck('message:send', text(conv.id));

    const update = next(ca, 'receipt:update');
    cb.emit('receipt', { conversationId: conv.id, seq: 1, kind: 'read' });
    expect(await update).toEqual({
      conversationId: conv.id,
      userId: b.id,
      lastDeliveredSeq: 1,
      lastReadSeq: 1,
    });
  });

  it('"typing..." doosre ko dikhta hai', async () => {
    const { a, b, conv } = await setupChat();
    const [ca, cb] = [await connect(0, a.token), await connect(1, b.token)];
    const typing = next(cb, 'typing');
    ca.emit('typing', { conversationId: conv.id, isTyping: true });
    expect(await typing).toEqual({ conversationId: conv.id, isTyping: true, userId: a.id });
  });
});

describe('presence', () => {
  it('B aata hai to A ko online, jaata hai to offline + last seen', async () => {
    const { a, b } = await setupChat();
    const ca = await connect(0, a.token);

    const online = next(ca, 'presence');
    const cb = await connect(1, b.token);
    expect(await online).toMatchObject({ userId: b.id, online: true });

    // Anjaan user (koi chat nahi) ka status nahi milta — sirf apne chat wale
    const stranger = await newUser();
    await connect(1, stranger.token);
    const query = await ca.emitWithAck('presence:query', { userIds: [b.id, stranger.id] });
    expect(query).toEqual({
      ok: true,
      presence: [expect.objectContaining({ userId: b.id, online: true })],
    });

    const offline = next(ca, 'presence');
    cb.disconnect();
    const update = await offline;
    expect(update).toMatchObject({ userId: b.id, online: false });
    expect(update.lastSeenAt).toBeTruthy();
  });
});

describe('rate limit', () => {
  it('bahut tez bhejne pe rate_limited (message save nahi), baaki users pe asar nahi', async () => {
    const { a, b, conv } = await setupChat();
    const [ca, cb] = [await connect(0, a.token), await connect(1, b.token)];
    throttled.add(a.id);
    try {
      const ack = await ca.emitWithAck('message:send', text(conv.id));
      expect(ack).toMatchObject({ ok: false, code: 'rate_limited' });
      expect(await countEvents(cb, 'message:new')).toBe(0);
      expect(await cb.emitWithAck('message:send', text(conv.id))).toMatchObject({ ok: true });
    } finally {
      throttled.delete(a.id);
    }
  });
});

describe('deleted account', () => {
  it('delete ke baad purane token se connect nahi; doosra uski chat mein reply nahi kar sakta', async () => {
    const { a, b, conv } = await setupChat();
    await deleteAccount(db, b.id);

    await expect(connect(1, b.token)).rejects.toThrow();
    const ca = await connect(0, a.token);
    expect(await ca.emitWithAck('message:send', text(conv.id))).toMatchObject({
      ok: false,
      code: 'forbidden',
      message: 'This account has been deleted',
    });
  });
});
