import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { listings } from './listings';
import { users } from './users';

/**
 * Listing pe "Call" — masked call ki request. Dono ke number ek doosre ko nahi dikhte
 * (provider pehle caller ko call karta hai, phir poster se jodta hai). Rate limit + broker ke leads isi se.
 */
export const callRequests = pgTable(
  'call_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    callerId: uuid('caller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    calleeId: uuid('callee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'connecting' (provider ne call shuru ki) | 'dev' (local, koi call nahi) | 'failed' */
    status: text('status').notNull(),
    /** Provider (Exotel / Knowlarity) ka call id — baad mein status / recording ke liye */
    providerCallId: text('provider_call_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('call_requests_caller_idx').on(t.callerId, t.createdAt)],
);

export type CallRequest = typeof callRequests.$inferSelect;
