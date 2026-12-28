import type {
  Ack,
  ChatMessage,
  ConversationSummary,
  PresenceUpdate,
  Receipt,
  SendMessage,
  ServerToClientEvents,
  Typing,
} from '@yes-broker/schemas';
import { messageContent } from '@yes-broker/schemas';
import type { ChatApi } from './client';
import type { ChatTransport } from './transport';

type SendBehaviour = 'ack' | 'timeout' | 'internal' | 'rate_limited' | 'forbidden';

/** Network ko control karne wala fake — test band/slow/wapas chalu kar sakta hai */
export class FakeTransport implements ChatTransport {
  connected = false;
  sent: SendMessage[] = [];
  receipts: Receipt[] = [];
  typing: Typing[] = [];
  /** Agli sends ka behaviour (queue), khaali ho to 'ack' */
  behaviours: SendBehaviour[] = [];
  private seqByConversation = new Map<string, number>();
  private statusHandlers: ((s: 'connected' | 'disconnected') => void)[] = [];
  private handlers: Partial<Record<keyof ServerToClientEvents, (payload: never) => void>> = {};

  constructor(private readonly userId: string) {}

  connect() {}
  disconnect() {
    this.goOffline();
  }

  goOnline() {
    this.connected = true;
    this.statusHandlers.forEach((h) => h('connected'));
  }

  goOffline() {
    this.connected = false;
    this.statusHandlers.forEach((h) => h('disconnected'));
  }

  onStatus(handler: (s: 'connected' | 'disconnected') => void) {
    this.statusHandlers.push(handler);
  }

  on<E extends keyof ServerToClientEvents>(event: E, handler: ServerToClientEvents[E]) {
    this.handlers[event] = handler as (payload: never) => void;
  }

  /** Server se event aaya */
  emit<E extends keyof ServerToClientEvents>(
    event: E,
    payload: Parameters<ServerToClientEvents[E]>[0],
  ) {
    this.handlers[event]?.(payload as never);
  }

  async sendMessage(input: SendMessage): Promise<Ack<{ message: ChatMessage }>> {
    this.sent.push(input);
    const behaviour = this.behaviours.shift() ?? 'ack';
    if (behaviour === 'timeout') throw new Error('operation has timed out');
    if (behaviour === 'internal') return { ok: false, code: 'internal', message: 'db down' };
    if (behaviour === 'rate_limited')
      return { ok: false, code: 'rate_limited', message: 'too fast' };
    if (behaviour === 'forbidden') return { ok: false, code: 'forbidden', message: 'nope' };
    const seq = (this.seqByConversation.get(input.conversationId) ?? 0) + 1;
    this.seqByConversation.set(input.conversationId, seq);
    return { ok: true, message: serverMessage(input.conversationId, seq, this.userId, input) };
  }

  setServerSeq(conversationId: string, seq: number) {
    this.seqByConversation.set(conversationId, seq);
  }

  sendReceipt(input: Receipt) {
    this.receipts.push(input);
  }

  sendTyping(input: Typing) {
    this.typing.push(input);
  }

  async queryPresence(userIds: string[]): Promise<Ack<{ presence: PresenceUpdate[] }>> {
    return {
      ok: true,
      presence: userIds.map((userId) => ({ userId, online: false, lastSeenAt: null })),
    };
  }
}

export function serverMessage(
  conversationId: string,
  seq: number,
  senderId: string,
  input?: Partial<SendMessage>,
): ChatMessage {
  return {
    id: `srv-${conversationId}-${seq}`,
    conversationId,
    seq,
    senderId,
    clientMsgId: input?.clientMsgId ?? `client-${senderId}-${seq}`,
    // Asli server jaisa: poora input ho to DB wala body + payload
    ...(input?.type && input.conversationId
      ? { type: input.type, ...messageContent(input as SendMessage) }
      : {
          type: 'text' as const,
          body: input && 'body' in input ? (input.body ?? null) : `msg ${seq}`,
          payload: null,
        }),
    createdAt: new Date(Date.UTC(2026, 11, 8, 10, 0, seq)).toISOString(),
  };
}

export function conversation(
  id: string,
  peerId: string,
  overrides: Partial<ConversationSummary> = {},
) {
  return {
    id,
    listingId: null,
    lastSeq: 0,
    lastMessage: null,
    myLastReadSeq: 0,
    unreadCount: 0,
    peers: [
      {
        id: peerId,
        phone: '+919000000000',
        name: 'Peer',
        deleted: false,
        lastDeliveredSeq: 0,
        lastReadSeq: 0,
      },
    ],
    ...overrides,
  } satisfies ConversationSummary;
}

/** In-memory "server" — listMessages afterSeq/beforeSeq asli API jaisa */
export class FakeApi implements ChatApi {
  conversations: ConversationSummary[] = [];
  messages: Record<string, ChatMessage[]> = {};
  calls: { conversationId: string; query: Record<string, unknown> }[] = [];

  listConversations = async () => this.conversations;

  listMessages = async (
    conversationId: string,
    query: { afterSeq?: number; beforeSeq?: number; limit?: number } = {},
  ) => {
    this.calls.push({ conversationId, query });
    let list = this.messages[conversationId] ?? [];
    const { afterSeq, beforeSeq, limit = 50 } = query;
    if (afterSeq !== undefined) return list.filter((m) => m.seq > afterSeq).slice(0, limit);
    if (beforeSeq !== undefined) list = list.filter((m) => m.seq < beforeSeq);
    return list.slice(-limit);
  };
}
