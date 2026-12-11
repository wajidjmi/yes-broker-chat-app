import type { ApiClient } from '@yes-broker/api-client';
import {
  imagePayload,
  messageContent,
  type ChatMessage,
  type ConversationSummary,
  type ImagePayload,
  type PresenceUpdate,
  type ReceiptUpdate,
  type SendMessage,
} from '@yes-broker/schemas';
import {
  fromServer,
  hasGapBefore,
  maxSeq,
  sortConversations,
  upsertMessages,
  type LocalMessage,
} from './messages';
import { MemoryOutboxStore, type OutboxStore, type PendingMessage } from './outbox-store';
import type { ChatTransport } from './transport';

export type ConnectionState = 'connecting' | 'online' | 'offline';

export interface ChatState {
  connection: ConnectionState;
  conversations: ConversationSummary[];
  messages: Record<string, LocalMessage[]>;
  /** Upar scroll karne pe aur purane messages hain? */
  hasOlder: Record<string, boolean>;
  /** conversationId → jo log type kar rahe hain */
  typing: Record<string, string[]>;
  presence: Record<string, PresenceUpdate>;
  activeConversationId: string | null;
}

export type ChatApi = Pick<ApiClient, 'listConversations' | 'listMessages'>;

export interface ChatClientOptions {
  userId: string;
  api: ChatApi;
  transport: ChatTransport;
  /** RN mein crypto.randomUUID nahi hota — expo-crypto wala do */
  generateId?: () => string;
  now?: () => Date;
  ackTimeoutMs?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
  random?: () => number;
  /** Pending messages kahan save hon (app band hone pe bhi bachein). Default: memory */
  outboxStore?: OutboxStore;
}

interface OutboxItem extends PendingMessage {
  attempt: number;
}

const PAGE = 50;
const TYPING_TTL_MS = 5000;
const TYPING_THROTTLE_MS = 3000;

/**
 * Chat ka poora client-side engine. UI sirf `subscribe` + `getState` use karta hai.
 *
 * Guarantees:
 * - Bheja message turant dikhta hai (optimistic) aur outbox se tab tak retry hota hai jab tak server ack na de
 * - Retry pe duplicate nahi (server clientMsgId se pehchaanta hai)
 * - Pending messages `outboxStore` mein — app band karke kholo to wapas dikhte hain aur chale jaate hain
 * - Reconnect pe chhoote messages sync, beech ka gap mile to fill
 */
export class ChatClient {
  private state: ChatState = {
    connection: 'connecting',
    conversations: [],
    messages: {},
    hasOlder: {},
    typing: {},
    presence: {},
    activeConversationId: null,
  };
  private readonly listeners = new Set<() => void>();
  private outbox: OutboxItem[] = [];
  /** Jin chats ki history server se aa chuki (sirf pending messages wali chat "loaded" nahi) */
  private readonly loaded = new Set<string>();
  /** Store ke saare kaam ek line mein — pehle load, phir add/remove usi order mein */
  private storeQueue: Promise<unknown> = Promise.resolve();
  private restored: Promise<void> | null = null;
  private flushing = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly lastTypingSent = new Map<string, number>();
  private appActive = true;
  private started = false;

  private readonly userId: string;
  private readonly api: ChatApi;
  private readonly transport: ChatTransport;
  private readonly generateId: () => string;
  private readonly now: () => Date;
  private readonly ackTimeoutMs: number;
  private readonly retryBaseMs: number;
  private readonly retryMaxMs: number;
  private readonly random: () => number;
  private readonly store: OutboxStore;

  constructor(options: ChatClientOptions) {
    this.userId = options.userId;
    this.api = options.api;
    this.transport = options.transport;
    this.generateId = options.generateId ?? (() => globalThis.crypto.randomUUID());
    this.now = options.now ?? (() => new Date());
    this.ackTimeoutMs = options.ackTimeoutMs ?? 10_000;
    this.retryBaseMs = options.retryBaseMs ?? 1000;
    this.retryMaxMs = options.retryMaxMs ?? 30_000;
    this.random = options.random ?? Math.random;
    this.store = options.outboxStore ?? new MemoryOutboxStore();
    this.bindTransport();
  }

  // ---------- React (useSyncExternalStore) ----------

  getState = (): ChatState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<ChatState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ---------- Lifecycle ----------

  start() {
    if (this.started) return;
    this.started = true;
    this.restored ??= this.restoreOutbox();
    this.transport.connect();
    void this.refreshConversations();
  }

  /** Pichhli baar ke pending messages (app band ho gayi thi) — screen pe wapas, aur bhejna shuru */
  whenRestored(): Promise<void> {
    return this.restored ?? Promise.resolve();
  }

  private async restoreOutbox() {
    let saved: PendingMessage[] = [];
    const load = this.store.load().then(
      (items) => void (saved = items),
      () => undefined, // storage kharab — memory se kaam chalao
    );
    this.storeQueue = load;
    await load;
    const queued = new Set(this.outbox.map((i) => i.input.clientMsgId));
    const fresh = saved.filter((p) => !queued.has(p.input.clientMsgId));
    for (const p of fresh) this.mergeMessages(p.input.conversationId, [this.toLocal(p)]);
    this.outbox = [...fresh.map((p) => ({ ...p, attempt: 0 })), ...this.outbox];
    void this.flush();
  }

  private persist(op: (store: OutboxStore) => Promise<void>) {
    this.storeQueue = this.storeQueue.then(() => op(this.store)).catch(() => undefined);
  }

  stop() {
    this.started = false;
    this.transport.disconnect();
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.typingTimers.forEach(clearTimeout);
  }

  /** App background mein ho to "read" (blue tick) mat bhejo */
  setAppActive(active: boolean) {
    this.appActive = active;
    if (active && this.state.activeConversationId) this.markRead(this.state.activeConversationId);
  }

  // ---------- Conversations ----------

  async refreshConversations() {
    const conversations = await this.api.listConversations();
    this.set({ conversations: sortConversations(conversations) });
    // Jo messages abhi aaye unhe ✓✓ (delivered)
    for (const c of conversations) {
      if (c.lastMessage && c.lastMessage.senderId !== this.userId && c.unreadCount > 0) {
        this.transport.sendReceipt({ conversationId: c.id, seq: c.lastSeq, kind: 'delivered' });
      }
    }
    void this.refreshPresence(conversations.flatMap((c) => c.peers.map((p) => p.id)));
  }

  /** "New chat" se aayi conversation list mein daalo */
  addConversation(conversation: ConversationSummary) {
    const others = this.state.conversations.filter((c) => c.id !== conversation.id);
    this.set({ conversations: sortConversations([conversation, ...others]) });
    void this.refreshPresence(conversation.peers.map((p) => p.id));
  }

  async openConversation(conversationId: string) {
    this.set({ activeConversationId: conversationId });
    if (!this.loaded.has(conversationId)) {
      this.loaded.add(conversationId);
      const latest = await this.api.listMessages(conversationId, { limit: PAGE });
      this.mergeMessages(conversationId, latest.map(fromServer));
      this.set({ hasOlder: { ...this.state.hasOlder, [conversationId]: latest.length === PAGE } });
    }
    this.markRead(conversationId);
  }

  closeConversation() {
    this.set({ activeConversationId: null });
  }

  async loadOlder(conversationId: string) {
    const list = this.state.messages[conversationId] ?? [];
    const oldest = list.find((m) => m.seq !== null)?.seq;
    if (!oldest || oldest <= 1 || this.state.hasOlder[conversationId] === false) return;
    const older = await this.api.listMessages(conversationId, { beforeSeq: oldest, limit: PAGE });
    this.mergeMessages(conversationId, older.map(fromServer));
    this.set({ hasOlder: { ...this.state.hasOlder, [conversationId]: older.length === PAGE } });
  }

  // ---------- Sending ----------

  sendText(conversationId: string, body: string) {
    const text = body.trim();
    if (!text) return;
    this.enqueue({ type: 'text', conversationId, clientMsgId: this.generateId(), body: text });
  }

  /** Photo pehle server pe upload ho chuki (`mediaUrl`) — message sirf link + size le jaata hai */
  sendImage(conversationId: string, image: ImagePayload, caption?: string) {
    this.enqueue({
      type: 'image',
      conversationId,
      clientMsgId: this.generateId(),
      ...image,
      ...(caption?.trim() && { caption: caption.trim() }),
    });
  }

  /** Failed message pe tap → dobara bhejo (same clientMsgId, isliye duplicate ka dar nahi) */
  retry(conversationId: string, clientMsgId: string) {
    const msg = this.state.messages[conversationId]?.find((m) => m.clientMsgId === clientMsgId);
    if (!msg?.failed) return;
    const input = resendInput(msg);
    if (!input) return;
    this.mergeMessages(conversationId, [{ ...msg, failed: false }]);
    this.queue({ input, createdAt: msg.createdAt });
  }

  setTyping(conversationId: string, isTyping: boolean) {
    const last = this.lastTypingSent.get(conversationId) ?? 0;
    const now = this.now().getTime();
    if (isTyping && now - last < TYPING_THROTTLE_MS) return;
    this.lastTypingSent.set(conversationId, isTyping ? now : 0);
    this.transport.sendTyping({ conversationId, isTyping });
  }

  private enqueue(input: SendMessage) {
    const pending: PendingMessage = { input, createdAt: this.now().toISOString() };
    this.mergeMessages(input.conversationId, [this.toLocal(pending)]);
    this.queue(pending);
  }

  private queue(pending: PendingMessage) {
    this.outbox.push({ ...pending, attempt: 0 });
    this.persist((s) => s.add(pending));
    void this.flush();
  }

  private toLocal({ input, createdAt }: PendingMessage): LocalMessage {
    return {
      id: input.clientMsgId,
      conversationId: input.conversationId,
      seq: null,
      senderId: this.userId,
      clientMsgId: input.clientMsgId,
      type: input.type,
      ...messageContent(input),
      createdAt,
    };
  }

  /** Outbox se nikalo (server ne le liya ya hamesha ke liye reject) */
  private dequeue() {
    const item = this.outbox.shift();
    if (item) this.persist((s) => s.remove(item.input.clientMsgId));
  }

  /** Outbox ek-ek karke, order mein. Network gaya to ruk jaata hai, wapas aane pe chal padta hai. */
  private async flush() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      while (this.outbox.length && this.transport.connected) {
        const item = this.outbox[0]!;
        let ack: Awaited<ReturnType<ChatTransport['sendMessage']>>;
        try {
          ack = await this.transport.sendMessage(item.input, this.ackTimeoutMs);
        } catch {
          this.scheduleRetry(item); // timeout — network slow/gaya
          return;
        }
        if (ack.ok) {
          this.dequeue();
          this.onServerMessage(ack.message);
        } else if (ack.code === 'internal' || ack.code === 'rate_limited') {
          this.scheduleRetry(item);
          return;
        } else {
          // invalid / forbidden — retry se theek nahi hoga
          this.dequeue();
          this.markFailed(item.input);
        }
      }
    } finally {
      this.flushing = false;
    }
  }

  private scheduleRetry(item: OutboxItem) {
    item.attempt += 1;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const exp = Math.min(this.retryMaxMs, this.retryBaseMs * 2 ** (item.attempt - 1));
    const delay = exp * (0.5 + this.random() * 0.5); // jitter
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.flush();
    }, delay);
  }

  private markFailed(input: SendMessage) {
    const msg = this.state.messages[input.conversationId]?.find(
      (m) => m.clientMsgId === input.clientMsgId,
    );
    if (msg) this.mergeMessages(input.conversationId, [{ ...msg, failed: true }]);
  }

  // ---------- Incoming ----------

  private bindTransport() {
    this.transport.onStatus((status) => {
      if (status === 'connected') {
        this.set({ connection: 'online' });
        void this.syncAfterReconnect();
      } else {
        this.set({ connection: this.started ? 'connecting' : 'offline' });
      }
    });
    this.transport.on('message:new', (m) => this.onServerMessage(m));
    this.transport.on('receipt:update', (u) => this.onReceipt(u));
    this.transport.on('typing', (t) => this.onTyping(t.conversationId, t.userId, t.isTyping));
    this.transport.on('presence', (p) =>
      this.set({ presence: { ...this.state.presence, [p.userId]: p } }),
    );
  }

  /** Connection wapas aaya: chhoote messages lao, phir pending messages bhejo */
  private async syncAfterReconnect() {
    void this.flush();
    await Promise.all([
      this.refreshConversations().catch(() => undefined),
      ...[...this.loaded].map((id) => this.fetchAfter(id).catch(() => undefined)),
    ]);
  }

  private async fetchAfter(
    conversationId: string,
    afterSeq = maxSeq(this.state.messages[conversationId] ?? []),
  ) {
    const missing = await this.api.listMessages(conversationId, { afterSeq, limit: 100 });
    if (missing.length) this.mergeMessages(conversationId, missing.map(fromServer));
    const lastIncoming = [...missing].reverse().find((m) => m.senderId !== this.userId);
    if (lastIncoming) this.acknowledge(conversationId, lastIncoming.seq);
  }

  private onServerMessage(message: ChatMessage) {
    const { conversationId } = message;
    const conversation = this.state.conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      // Kisi ne pehli baar message kiya — nayi chat list mein lao
      void this.refreshConversations();
    } else {
      const isMine = message.senderId === this.userId;
      const isActive = this.state.activeConversationId === conversationId && this.appActive;
      const updated: ConversationSummary = {
        ...conversation,
        lastSeq: Math.max(conversation.lastSeq, message.seq),
        lastMessage:
          !conversation.lastMessage || message.seq >= conversation.lastMessage.seq
            ? message
            : conversation.lastMessage,
        unreadCount: isMine || isActive ? conversation.unreadCount : conversation.unreadCount + 1,
      };
      this.set({
        conversations: sortConversations([
          updated,
          ...this.state.conversations.filter((c) => c.id !== conversationId),
        ]),
      });
    }

    // Chat khuli nahi par list hai (app restart ke pending messages) — tab bhi daalo, warna 🕓 atka rahe
    const loaded = this.state.messages[conversationId];
    if (loaded) {
      // Gap check aur "kahaan se laana hai" — naya message daalne se PEHLE (sirf poori history wali chat)
      const gapAfter =
        this.loaded.has(conversationId) && hasGapBefore(loaded, message.seq)
          ? maxSeq(loaded)
          : null;
      this.mergeMessages(conversationId, [fromServer(message)]);
      if (gapAfter !== null) void this.fetchAfter(conversationId, gapAfter).catch(() => undefined);
    }
    if (message.senderId !== this.userId) {
      this.onTyping(conversationId, message.senderId, false);
      this.acknowledge(conversationId, message.seq);
    }
  }

  /** Message mila: chat khuli hai to blue tick, warna ✓✓ */
  private acknowledge(conversationId: string, seq: number) {
    if (this.state.activeConversationId === conversationId && this.appActive) {
      this.markRead(conversationId, seq);
    } else {
      this.transport.sendReceipt({ conversationId, seq, kind: 'delivered' });
    }
  }

  private markRead(conversationId: string, upTo?: number) {
    const conversation = this.state.conversations.find((c) => c.id === conversationId);
    const seq = upTo ?? conversation?.lastSeq ?? maxSeq(this.state.messages[conversationId] ?? []);
    if (!seq) return;
    if (conversation) {
      this.set({
        conversations: this.state.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, unreadCount: 0, myLastReadSeq: Math.max(c.myLastReadSeq, seq) }
            : c,
        ),
      });
    }
    this.transport.sendReceipt({ conversationId, seq, kind: 'read' });
  }

  private onReceipt(update: ReceiptUpdate) {
    this.set({
      conversations: this.state.conversations.map((c) =>
        c.id !== update.conversationId
          ? c
          : {
              ...c,
              peers: c.peers.map((p) =>
                p.id === update.userId
                  ? {
                      ...p,
                      lastDeliveredSeq: Math.max(p.lastDeliveredSeq, update.lastDeliveredSeq),
                      lastReadSeq: Math.max(p.lastReadSeq, update.lastReadSeq),
                    }
                  : p,
              ),
            },
      ),
    });
  }

  private onTyping(conversationId: string, userId: string, isTyping: boolean) {
    const key = `${conversationId}:${userId}`;
    const timer = this.typingTimers.get(key);
    if (timer) clearTimeout(timer);

    const current = this.state.typing[conversationId] ?? [];
    const without = current.filter((u) => u !== userId);
    const next = isTyping ? [...without, userId] : without;
    if (next.length !== current.length)
      this.set({ typing: { ...this.state.typing, [conversationId]: next } });

    // "typing..." band ka signal na aaye (network gaya) to bhi 5 sec baad hata do
    if (isTyping) {
      this.typingTimers.set(
        key,
        setTimeout(() => this.onTyping(conversationId, userId, false), TYPING_TTL_MS),
      );
    }
  }

  private async refreshPresence(userIds: string[]) {
    const unique = [...new Set(userIds)];
    if (!unique.length || !this.transport.connected) return;
    try {
      const res = await this.transport.queryPresence(unique, this.ackTimeoutMs);
      if (!res.ok) return;
      const presence = { ...this.state.presence };
      for (const p of res.presence) presence[p.userId] = p;
      this.set({ presence });
    } catch {
      // presence zaroori nahi — agli baar
    }
  }

  private mergeMessages(conversationId: string, incoming: LocalMessage[]) {
    this.set({
      messages: {
        ...this.state.messages,
        [conversationId]: upsertMessages(this.state.messages[conversationId] ?? [], incoming),
      },
    });
  }
}

/** Screen wale message se wapas bhejne layak input (sirf text aur photo — baaki types abhi app se nahi bhejte) */
function resendInput(m: LocalMessage): SendMessage | null {
  const base = { conversationId: m.conversationId, clientMsgId: m.clientMsgId };
  if (m.type === 'text' && m.body) return { ...base, type: 'text', body: m.body };
  const image = imagePayload(m);
  if (image) return { ...base, type: 'image', ...image, ...(m.body && { caption: m.body }) };
  return null;
}
