import type { Server as HttpServer } from 'node:http';
import type { RateLimiter, TokenService } from '@yes-broker/auth';
import {
  appendMessage,
  findDeletedUserIds,
  findLastSeen,
  getMemberIds,
  getPeerIds,
  isActiveUser,
  markReceipt,
  touchLastSeen,
  type Database,
} from '@yes-broker/db';
import {
  CHAT_MESSAGES_PER_MINUTE,
  presenceQuerySchema,
  receiptSchema,
  sendMessageSchema,
  typingSchema,
  type AckError,
  type ClientToServerEvents,
  type PresenceUpdate,
  type ServerToClientEvents,
} from '@yes-broker/schemas';
import { Server, type Socket } from 'socket.io';
import type { PresenceStore } from './presence';
import { notifyOfflineMembers, type PushSender } from './push';

interface SocketData {
  userId: string;
}

export type ChatIo = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
type ChatSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export interface ChatServerDeps {
  db: Database;
  tokens: TokenService;
  presence: PresenceStore;
  /** Kai gateway servers ke beech messages pahunchane ke liye (Redis adapter) */
  adapter?: Parameters<ChatIo['adapter']>[0];
  /** Offline members ko notification — na do to push band (tests, ya bina Expo ke) */
  push?: PushSender;
  /** Spam / bot rokne ke liye — na do to koi limit nahi (purane tests) */
  rateLimiter?: RateLimiter;
  /** Browser (Expo web) kin domains se connect kar sakta hai; khaali = sab (local) */
  corsOrigins?: string[];
  logger?: Pick<Console, 'error' | 'info'>;
}

/** Har user ka ek "room" — uske saare devices isme hote hain, chahe kisi bhi server pe connected hon */
export const userRoom = (userId: string) => `user:${userId}`;

const fail = (code: AckError['code'], message: string): AckError => ({ ok: false, code, message });

export interface ChatServer {
  io: ChatIo;
  /** Naye connections band, saare sockets disconnect, aur chal rahe handlers (last seen etc.) poore hone tak wait */
  close(): Promise<void>;
}

export function createChatServer(httpServer: HttpServer, deps: ChatServerDeps): ChatServer {
  const { db, tokens, presence, logger = console } = deps;
  const inFlight = new Set<Promise<void>>();

  const io: ChatIo = new Server(httpServer, {
    // Sirf WebSocket: load balancer pe sticky sessions ki zaroorat nahi
    transports: ['websocket'],
    cors: { origin: deps.corsOrigins?.length ? deps.corsOrigins : true },
    pingInterval: 25_000,
    pingTimeout: 20_000,
    // Sabse bada event = 4000 akshar ka message (~16 KB UTF-8). 1 MB default bekaar ka bada hai
    maxHttpBufferSize: 64 * 1024,
  });
  if (deps.adapter) io.adapter(deps.adapter);

  io.use(async (socket, next) => {
    try {
      const claims = await tokens.verify(String(socket.handshake.auth?.token ?? ''));
      // Account delete ho chuka → purana token yahan bhi nahi chalega
      if (!(await isActiveUser(db, claims.sub))) throw new Error('deleted');
      socket.data.userId = claims.sub;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  async function broadcastPresence(userId: string, update: PresenceUpdate) {
    const peers = await getPeerIds(db, userId);
    if (peers.length) io.to(peers.map(userRoom)).emit('presence', update);
  }

  io.on('connection', (socket: ChatSocket) => {
    const userId = socket.data.userId;
    // Direct chat ke members badalte nahi — har typing/receipt pe DB query na ho
    const memberCache = new Map<string, string[]>();
    const membersOf = async (conversationId: string) => {
      let members = memberCache.get(conversationId);
      if (!members) {
        members = await getMemberIds(db, conversationId);
        if (members.includes(userId)) memberCache.set(conversationId, members);
      }
      return members.includes(userId) ? members : undefined;
    };
    const othersOf = (members: string[]) => members.filter((m) => m !== userId);
    const othersIn = (members: string[]) => othersOf(members).map(userRoom);

    /** Handler ka error poore server ko na giraye */
    const safe =
      <A extends unknown[]>(name: string, fn: (...args: A) => Promise<void>) =>
      (...args: A) => {
        const task = fn(...args).catch((err) => logger.error(`[chat] ${name} failed`, err));
        inFlight.add(task);
        void task.finally(() => inFlight.delete(task));
      };

    // Handlers pehle register karo — connect ka async kaam baad mein, taaki koi event miss na ho
    socket.on(
      'message:send',
      safe('message:send', async (raw, ack) => {
        if (typeof ack !== 'function') return;
        const parsed = sendMessageSchema.safeParse(raw);
        if (!parsed.success)
          return ack(fail('invalid', parsed.error.issues[0]?.message ?? 'Invalid'));

        const members = await membersOf(parsed.data.conversationId);
        if (!members) return ack(fail('forbidden', 'You are not a member of this chat'));

        // Doosre ne account delete kar diya — reply nahi jaata (WhatsApp jaisa)
        if ((await findDeletedUserIds(db, othersOf(members))).length)
          return ack(fail('forbidden', 'This account has been deleted'));

        if (deps.rateLimiter) {
          const r = await deps.rateLimiter.hit(`chat-send:${userId}`, {
            limit: CHAT_MESSAGES_PER_MINUTE,
            windowMs: 60_000,
          });
          if (!r.allowed)
            return ack(fail('rate_limited', 'You are sending messages too fast. Please wait.'));
        }

        try {
          const { message, duplicate } = await appendMessage(db, userId, parsed.data);
          ack({ ok: true, message });
          // Retry wala duplicate dobara broadcast nahi hota — receiver sync se le lega
          if (!duplicate) {
            io.to(members.map(userRoom)).emit('message:new', message);
            // Ack ke baad, alag se — notification slow ho to bhi message nahi rukta
            if (deps.push) {
              const push = deps.push;
              safe('push', async () => {
                await notifyOfflineMembers({ db, presence, push }, message, members);
              })();
            }
          }
        } catch (err) {
          ack(fail('internal', 'Message could not be saved, please retry'));
          throw err;
        }
      }),
    );

    socket.on(
      'receipt',
      safe('receipt', async (raw) => {
        const parsed = receiptSchema.safeParse(raw);
        if (!parsed.success) return;
        const members = await membersOf(parsed.data.conversationId);
        if (!members) return;
        const update = await markReceipt(db, { ...parsed.data, userId });
        if (update) io.to(othersIn(members)).emit('receipt:update', update);
      }),
    );

    socket.on(
      'typing',
      safe('typing', async (raw) => {
        const parsed = typingSchema.safeParse(raw);
        if (!parsed.success) return;
        const members = await membersOf(parsed.data.conversationId);
        if (members) io.to(othersIn(members)).emit('typing', { ...parsed.data, userId });
      }),
    );

    socket.on(
      'presence:query',
      safe('presence:query', async (raw, ack) => {
        if (typeof ack !== 'function') return;
        const parsed = presenceQuerySchema.safeParse(raw);
        if (!parsed.success) return ack(fail('invalid', 'Invalid user ids'));
        // Sirf unka status jinke saath meri chat hai — warna koi bhi kisi broker ka online/last seen track kar leta
        const peers = new Set(await getPeerIds(db, userId));
        const ids = parsed.data.userIds.filter((id) => peers.has(id));
        const [online, rows] = await Promise.all([
          presence.onlineUserIds(ids),
          findLastSeen(db, ids),
        ]);
        ack({
          ok: true,
          presence: rows.map((r) => ({
            userId: r.id,
            online: online.has(r.id),
            lastSeenAt: online.has(r.id) ? null : (r.lastSeenAt?.toISOString() ?? null),
          })),
        });
      }),
    );

    socket.on(
      'disconnect',
      safe('disconnect', async () => {
        if (!(await presence.disconnect(userId))) return;
        const at = new Date();
        await touchLastSeen(db, userId, at);
        await broadcastPresence(userId, { userId, online: false, lastSeenAt: at.toISOString() });
      }),
    );

    void socket.join(userRoom(userId));
    safe('connect', async () => {
      if (await presence.connect(userId)) {
        await broadcastPresence(userId, { userId, online: true, lastSeenAt: null });
      }
    })();
  });

  return {
    io,
    async close() {
      await io.close();
      while (inFlight.size) await Promise.allSettled([...inFlight]);
    },
  };
}
