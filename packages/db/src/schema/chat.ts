import {
  bigint,
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { conversationKind, messageType } from './enums';
import { listings } from './listings';
import { users } from './users';

const seq = (name: string) => bigint(name, { mode: 'number' });

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: conversationKind('kind').notNull().default('direct'),
    /** Kis listing ke baare mein chat shuru hui (chat ke upar property card) */
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
    /**
     * Number type karke shuru hui chat — sirf yahan doosre ka phone dikhta hai. Listing se shuru hui chat mein
     * kabhi nahi (masking), listing baad mein delete ho jaaye tab bhi.
     */
    startedByPhone: boolean('started_by_phone').notNull().default(false),
    /**
     * Same do users + same listing ki ek hi chat bane: sorted user ids + listing id.
     * Dono taraf se ek saath "Chat" dabane pe bhi duplicate nahi banegi.
     */
    directKey: text('direct_key').unique(),
    /** Har naye message ko last_seq + 1 milta hai — ordering aur gap detection isi se */
    lastSeq: seq('last_seq').notNull().default(0),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('conversations_last_message_idx').on(t.lastMessageAt)],
);

export const conversationMembers = pgTable(
  'conversation_members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    /** ✓✓ (delivered) aur blue tick (read) — seq tak sab delivered/read */
    lastDeliveredSeq: seq('last_delivered_seq').notNull().default(0),
    lastReadSeq: seq('last_read_seq').notNull().default(0),
    mutedUntil: timestamp('muted_until', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_members_user_idx').on(t.userId),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    seq: seq('seq').notNull(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id),
    /** Phone ka banaya ID — retry pe duplicate message nahi banega */
    clientMsgId: uuid('client_msg_id').notNull(),
    type: messageType('type').notNull(),
    body: text('body'),
    /** image / listing_card / location ka data */
    payload: jsonb('payload'),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('messages_conversation_seq_uq').on(t.conversationId, t.seq),
    unique('messages_sender_client_msg_uq').on(t.senderId, t.clientMsgId),
  ],
);

export type Conversation = typeof conversations.$inferSelect;
export type ConversationMember = typeof conversationMembers.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
