import { date, index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { conversations } from './chat';
import { reportReason, reportStatus, reportTarget } from './enums';
import { listings } from './listings';
import { users } from './users';

/** "Report" — listing ya chat mein user. Team dekhti hai (abhi SQL se, baad mein admin panel) */
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id),
    target: reportTarget('target').notNull(),
    /** Listing report: woh listing (delete ho jaaye to bhi report rehti hai) */
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
    /** Jiske khilaaf: listing ka poster, ya chat ka doosra member */
    reportedUserId: uuid('reported_user_id')
      .notNull()
      .references(() => users.id),
    /** User report kis chat se aayi — team messages dekh sake */
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    reason: reportReason('reason').notNull(),
    details: text('details'),
    status: reportStatus('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    index('reports_status_idx').on(t.status, t.createdAt),
    index('reports_listing_idx').on(t.listingId),
    index('reports_reported_user_idx').on(t.reportedUserId),
  ],
);

export type Report = typeof reports.$inferSelect;

/**
 * Kisne kaunsi listing kis din dekhi (India ka din). Ek user din mein kitni bhi baar khole = 1 view.
 * Primary key hi dedup karti hai.
 */
export const listingViews = pgTable(
  'listing_views',
  {
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    viewerId: uuid('viewer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: date('day').notNull(),
  },
  (t) => [primaryKey({ columns: [t.listingId, t.viewerId, t.day] })],
);
