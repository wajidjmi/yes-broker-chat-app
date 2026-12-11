import { and, count, eq, gte } from 'drizzle-orm';
import type { Database } from '../client';
import { callRequests, listings, users } from '../schema';

/** Call kisko jaayegi — listing ka poster (number sirf server pe, app ko kabhi nahi) */
export async function getCallTarget(db: Database, listingId: string) {
  const [row] = await db
    .select({
      posterId: listings.postedBy,
      posterPhone: users.phone,
      posterName: users.name,
      status: listings.status,
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.postedBy))
    .where(eq(listings.id, listingId));
  return row;
}

/** Pichhle `since` ke baad is user ne kitni calls ki — paisa lagta hai, isliye limit */
export async function countCallsSince(db: Database, callerId: string, since: Date) {
  const [row] = await db
    .select({ n: count() })
    .from(callRequests)
    .where(and(eq(callRequests.callerId, callerId), gte(callRequests.createdAt, since)));
  return row?.n ?? 0;
}

export async function recordCallRequest(
  db: Database,
  input: Pick<
    typeof callRequests.$inferInsert,
    'listingId' | 'callerId' | 'calleeId' | 'status' | 'providerCallId'
  >,
) {
  const [row] = await db.insert(callRequests).values(input).returning();
  return row!;
}
