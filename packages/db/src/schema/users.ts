import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { userRole } from './enums';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** E.164 format: +919876543210 */
  phone: text('phone').notNull().unique(),
  name: text('name'),
  role: userRole('role'),
  companyName: text('company_name'),
  avatarUrl: text('avatar_url'),
  isVerified: boolean('is_verified').notNull().default(false),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  /**
   * Account delete hua. Row rehti hai (doosre ki chat history mein messages ka sender), par phone / naam
   * mita diye jaate hain — usi number se dobara login = naya account.
   */
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  ...timestamps,
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

/**
 * Phone ka push token (Expo). Ek user ke kai phone; ek phone pe naya user login kare to token usi ka ho jaata hai.
 * Token hi primary key — ek device ek hi user ko notification paaye.
 */
export const pushTokens = pgTable(
  'push_tokens',
  {
    token: text('token').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'ios' | 'android' */
    platform: text('platform').notNull(),
    ...timestamps,
  },
  (t) => [index('push_tokens_user_idx').on(t.userId)],
);

export type PushToken = typeof pushTokens.$inferSelect;
