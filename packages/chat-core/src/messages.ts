import type { ChatMessage, ConversationSummary } from '@yes-broker/schemas';

/** Screen pe dikhne wala message — server se confirm ho chuka ya abhi bhej rahe hain (pending) */
export interface LocalMessage extends Omit<ChatMessage, 'seq'> {
  /** null = abhi server tak nahi pahuncha */
  seq: number | null;
  failed?: boolean;
}

export const fromServer = (m: ChatMessage): LocalMessage => ({ ...m });

const compare = (a: LocalMessage, b: LocalMessage) => {
  // Confirmed messages seq se; pending hamesha unke baad, bheje gaye order mein
  if (a.seq !== null && b.seq !== null) return a.seq - b.seq;
  if (a.seq !== null) return -1;
  if (b.seq !== null) return 1;
  return a.createdAt.localeCompare(b.createdAt);
};

/**
 * Message list mein daalo ya update karo. Duplicate kabhi nahi:
 * same clientMsgId (apna echo / ack) ya same seq (sync mein dobara aaya) = replace.
 */
export function upsertMessages(list: LocalMessage[], incoming: LocalMessage[]): LocalMessage[] {
  const next = [...list];
  for (const msg of incoming) {
    const i = next.findIndex(
      (m) =>
        (m.clientMsgId === msg.clientMsgId && m.senderId === msg.senderId) ||
        (msg.seq !== null && m.seq === msg.seq),
    );
    if (i === -1) next.push(msg);
    else if (next[i]!.seq === null || msg.seq !== null) next[i] = msg; // confirmed ko pending se overwrite mat karo
  }
  return next.sort(compare);
}

/** Sabse bada confirmed seq — reconnect pe "iske baad ke do" */
export function maxSeq(list: LocalMessage[]): number {
  let max = 0;
  for (const m of list) if (m.seq !== null && m.seq > max) max = m.seq;
  return max;
}

/** Beech mein koi message chhoot gaya? (jaise 3 ke baad seedha 5 aaya) */
export function hasGapBefore(list: LocalMessage[], incomingSeq: number): boolean {
  const known = maxSeq(list);
  return known > 0 && incomingSeq > known + 1;
}

export type TickStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

/** WhatsApp ticks: 🕓 pending, ✓ sent, ✓✓ delivered, ✓✓ (blue) read. Sirf apne messages ke liye. */
export function tickStatus(
  message: LocalMessage,
  conversation: Pick<ConversationSummary, 'peers'> | undefined,
): TickStatus {
  if (message.failed) return 'failed';
  if (message.seq === null) return 'pending';
  const peers = conversation?.peers ?? [];
  if (peers.length === 0) return 'sent';
  const seq = message.seq;
  if (peers.every((p) => p.lastReadSeq >= seq)) return 'read';
  if (peers.every((p) => p.lastDeliveredSeq >= seq)) return 'delivered';
  return 'sent';
}

/** Chat list ka order: jisme latest message, woh upar */
export function sortConversations(list: ConversationSummary[]): ConversationSummary[] {
  const at = (c: ConversationSummary) => c.lastMessage?.createdAt ?? '';
  return [...list].sort((a, b) => at(b).localeCompare(at(a)));
}
