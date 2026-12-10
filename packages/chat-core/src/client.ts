import type { ApiClient } from '@yes-broker/api-client';
import type {
  ChatMessage,
  ConversationSummary,
  PresenceUpdate,
  ReceiptUpdate,
  SendMessage,
} from '@yes-broker/schemas';
import {
  fromServer,
  hasGapBefore,
  maxSeq,
  sortConversations,
  upsertMessages,
  type LocalMessage,
} from './messages';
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
}

interface OutboxItem {
  input: SendMessage;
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
  private readonly outbox: OutboxItem[] = [];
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
    this.transport.connect();
    void this.refreshConversations();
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
    if (!this.state.messages[conversationId]) {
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

  /** Failed message pe tap → dobara bhejo (same clientMsgId, isliye duplicate ka dar nahi) */
  retry(conversationId: string, clientMsgId: string) {
    const msg = this.state.messages[conversationId]?.find((m) => m.clientMsgId === clientMsgId);
    if (!msg?.failed || msg.type !== 'text' || !msg.body) return;
    this.mergeMessages(conversationId, [{ ...msg, failed: false }]);
    this.outbox.push({
      input: { type: 'text', conversationId, clientMsgId, body: msg.body },
      attempt: 0,
    });
    void this.flush();
  }

  setTyping(conversationId: string, isTyping: boolean) {
    const last = this.lastTypingSent.get(conversationId) ?? 0;
    const now = this.now().getTime();
    if (isTyping && now - last < TYPING_THROTTLE_MS) return;
    this.lastTypingSent.set(conversationId, isTyping ? now : 0);
    this.transport.sendTyping({ conversationId, isTyping });
  }

  private enqueue(input: SendMessage) {
    const local: LocalMessage = {
      id: input.clientMsgId,
      conversationId: input.conversationId,
      seq: null,
      senderId: this.userId,
      clientMsgId: input.clientMsgId,
      type: input.type,
      body: input.type === 'text' ? input.body : null,
      payload: null,
      createdAt: this.now().toISOString(),
    };
    this.mergeMessages(input.conversationId, [local]);
    this.outbox.push({ input, attempt: 0 });
    void this.flush();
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
          this.outbox.shift();
          this.onServerMessage(ack.message);
        } else if (ack.code === 'internal') {
          this.scheduleRetry(item);
          return;
        } else {
          // invalid / forbidden — retry se theek nahi hoga
          this.outbox.shift();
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
      ...Object.keys(this.state.messages).map((id) => this.fetchAfter(id).catch(() => undefined)),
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

    const loaded = this.state.messages[conversationId];
    if (loaded) {
      // Gap check aur "kahaan se laana hai" — naya message daalne se PEHLE
      const gapAfter = hasGapBefore(loaded, message.seq) ? maxSeq(loaded) : null;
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
