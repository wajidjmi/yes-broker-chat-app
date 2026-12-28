import {
  messageContent,
  type ChatMessage,
  type ConversationSummary,
  type ListMessagesQuery,
  type ReceiptUpdate,
  type SendMessage,
} from '@yes-broker/schemas';
import { and, asc, desc, eq, gt, inArray, lt, ne, sql } from 'drizzle-orm';
import type { Database } from '../client';
import {
  conversationMembers,
  conversations,
  messages,
  users,
  type Conversation,
  type Message,
} from '../schema';

export const toChatMessage = (m: Message): ChatMessage => ({
  id: m.id,
  conversationId: m.conversationId,
  seq: m.seq,
  senderId: m.senderId,
  clientMsgId: m.clientMsgId,
  type: m.type,
  body: m.body,
  payload: (m.payload as Record<string, unknown> | null) ?? null,
  createdAt: m.createdAt.toISOString(),
});

/** Same do users (+ same listing) ki hamesha ek hi chat — order se farak nahi padta */
export function directKeyFor(userA: string, userB: string, listingId?: string | null): string {
  return [[userA, userB].sort().join(':'), listingId ?? ''].join('|');
}

export async function getOrCreateDirectConversation(
  db: Database,
  input: { userA: string; userB: string; listingId?: string | null },
): Promise<Conversation> {
  if (input.userA === input.userB) throw new Error('Khud se chat nahi ho sakti');
  const directKey = directKeyFor(input.userA, input.userB, input.listingId);

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(conversations)
      .values({
        kind: 'direct',
        directKey,
        listingId: input.listingId ?? null,
        startedByPhone: !input.listingId,
      })
      .onConflictDoNothing({ target: conversations.directKey })
      .returning();
    const conversation =
      created ??
      (await tx.query.conversations.findFirst({ where: eq(conversations.directKey, directKey) }));

    await tx
      .insert(conversationMembers)
      .values([
        { conversationId: conversation!.id, userId: input.userA },
        { conversationId: conversation!.id, userId: input.userB },
      ])
      .onConflictDoNothing();
    return conversation!;
  });
}

export async function getMemberIds(db: Database, conversationId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId));
  return rows.map((r) => r.userId);
}

/** Jin users ke saath meri koi bhi chat hai — presence (online/offline) inhe batana hai */
export async function getPeerIds(db: Database, userId: string): Promise<string[]> {
  const mine = db
    .select({ id: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(eq(conversationMembers.userId, userId));
  const rows = await db
    .selectDistinct({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(
      and(
        inArray(conversationMembers.conversationId, mine),
        ne(conversationMembers.userId, userId),
      ),
    );
  return rows.map((r) => r.userId);
}

/**
 * Message save karta hai. Guarantees:
 * - Har conversation mein seq 1, 2, 3... bina gap ke (conversation row lock)
 * - Same (sender, clientMsgId) dobara aaye to naya message nahi banta — purana wapas milta hai
 * - Sender ke liye apna message read/delivered mark ho jaata hai
 */
export async function appendMessage(
  db: Database,
  senderId: string,
  input: SendMessage,
): Promise<{ message: ChatMessage; duplicate: boolean }> {
  return db.transaction(async (tx) => {
    // Lock: is conversation ke saare sends ek-ek karke chalenge
    await tx.execute(
      sql`select 1 from ${conversations} where ${conversations.id} = ${input.conversationId} for update`,
    );

    const existing = await tx.query.messages.findFirst({
      where: and(eq(messages.senderId, senderId), eq(messages.clientMsgId, input.clientMsgId)),
    });
    if (existing) return { message: toChatMessage(existing), duplicate: true };

    const [conv] = await tx
      .update(conversations)
      .set({ lastSeq: sql`${conversations.lastSeq} + 1`, lastMessageAt: new Date() })
      .where(eq(conversations.id, input.conversationId))
      .returning({ lastSeq: conversations.lastSeq });
    if (!conv) throw new Error('Conversation nahi mili');

    const [row] = await tx
      .insert(messages)
      .values({
        conversationId: input.conversationId,
        seq: conv.lastSeq,
        senderId,
        clientMsgId: input.clientMsgId,
        type: input.type,
        ...messageContent(input),
      })
      .returning();

    await tx
      .update(conversationMembers)
      .set({ lastDeliveredSeq: conv.lastSeq, lastReadSeq: conv.lastSeq })
      .where(
        and(
          eq(conversationMembers.conversationId, input.conversationId),
          eq(conversationMembers.userId, senderId),
        ),
      );

    return { message: toChatMessage(row!), duplicate: false };
  });
}

/**
 * ✓✓ / blue tick. Seq sirf aage badhta hai (GREATEST) aur conversation ke last_seq se aage nahi ja sakta.
 * Read hone ka matlab delivered bhi.
 */
export async function markReceipt(
  db: Database,
  input: { conversationId: string; userId: string; seq: number; kind: 'delivered' | 'read' },
): Promise<ReceiptUpdate | undefined> {
  const capped = sql`least(${input.seq}, (select ${conversations.lastSeq} from ${conversations} where ${conversations.id} = ${input.conversationId}))`;
  const delivered = sql`greatest(${conversationMembers.lastDeliveredSeq}, ${capped})`;
  const [row] = await db
    .update(conversationMembers)
    .set(
      input.kind === 'read'
        ? {
            lastDeliveredSeq: delivered,
            lastReadSeq: sql`greatest(${conversationMembers.lastReadSeq}, ${capped})`,
          }
        : { lastDeliveredSeq: delivered },
    )
    .where(
      and(
        eq(conversationMembers.conversationId, input.conversationId),
        eq(conversationMembers.userId, input.userId),
      ),
    )
    .returning();
  if (!row) return undefined;
  return {
    conversationId: row.conversationId,
    userId: row.userId,
    lastDeliveredSeq: row.lastDeliveredSeq,
    lastReadSeq: row.lastReadSeq,
  };
}

export async function listMessages(
  db: Database,
  conversationId: string,
  query: ListMessagesQuery,
): Promise<ChatMessage[]> {
  const { afterSeq, beforeSeq, limit } = query;
  const filters = [eq(messages.conversationId, conversationId)];
  if (afterSeq !== undefined) filters.push(gt(messages.seq, afterSeq));
  if (beforeSeq !== undefined) filters.push(lt(messages.seq, beforeSeq));

  // afterSeq: aage ke messages purane se naye. Warna: sabse naye `limit` messages.
  const rows = await db
    .select()
    .from(messages)
    .where(and(...filters))
    .orderBy(afterSeq !== undefined ? asc(messages.seq) : desc(messages.seq))
    .limit(limit);
  if (afterSeq === undefined) rows.reverse();
  return rows.map(toChatMessage);
}

export async function listConversations(
  db: Database,
  userId: string,
): Promise<ConversationSummary[]> {
  const mine = await db
    .select({ conversation: conversations, myLastReadSeq: conversationMembers.lastReadSeq })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(eq(conversationMembers.userId, userId))
    .orderBy(sql`${conversations.lastMessageAt} desc nulls last`, desc(conversations.createdAt));
  if (mine.length === 0) return [];

  const ids = mine.map((m) => m.conversation.id);
  const [peerRows, lastMessages] = await Promise.all([
    db
      .select({
        conversationId: conversationMembers.conversationId,
        id: users.id,
        phone: users.phone,
        name: users.name,
        deletedAt: users.deletedAt,
        lastDeliveredSeq: conversationMembers.lastDeliveredSeq,
        lastReadSeq: conversationMembers.lastReadSeq,
      })
      .from(conversationMembers)
      .innerJoin(users, eq(users.id, conversationMembers.userId))
      .where(
        and(
          inArray(conversationMembers.conversationId, ids),
          ne(conversationMembers.userId, userId),
        ),
      ),
    db
      .select()
      .from(messages)
      .innerJoin(
        conversations,
        and(eq(conversations.id, messages.conversationId), eq(conversations.lastSeq, messages.seq)),
      )
      .where(inArray(messages.conversationId, ids)),
  ]);

  return mine.map(({ conversation: c, myLastReadSeq }) => {
    const last = lastMessages.find((r) => r.messages.conversationId === c.id)?.messages;
    return {
      id: c.id,
      listingId: c.listingId,
      lastSeq: c.lastSeq,
      lastMessage: last ? toChatMessage(last) : null,
      myLastReadSeq,
      unreadCount: Math.max(0, c.lastSeq - myLastReadSeq),
      peers: peerRows
        .filter((p) => p.conversationId === c.id)
        // Listing wali chat mein number kabhi nahi (masking) — sirf number se shuru hui chat mein.
        // Deleted account: na naam na number, bas "Deleted account"
        .map(({ conversationId: _c, phone, name, deletedAt, ...peer }) => ({
          ...peer,
          name: deletedAt ? null : name,
          phone: c.startedByPhone && !deletedAt ? phone : null,
          deleted: deletedAt !== null,
        })),
    };
  });
}

export async function getConversationSummary(
  db: Database,
  userId: string,
  conversationId: string,
): Promise<ConversationSummary | undefined> {
  return (await listConversations(db, userId)).find((c) => c.id === conversationId);
}
