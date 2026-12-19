import type { MyProfile, PublicUser } from '@yes-broker/schemas';
import { and, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { Database } from '../client';
import {
  callRequests,
  listingMedia,
  listings,
  listingViews,
  messages,
  pushTokens,
  users,
  type User,
} from '../schema';

export const toPublicUser = (u: Pick<User, 'id' | 'phone' | 'name'>): PublicUser => ({
  id: u.id,
  phone: u.phone,
  name: u.name,
});

export const toMyProfile = (u: User): MyProfile => ({
  ...toPublicUser(u),
  role: u.role,
  companyName: u.companyName,
});

/** Login ya "is number se chat karo" — user na ho to bana deta hai */
export async function upsertUserByPhone(db: Database, phone: string): Promise<User> {
  const [user] = await db
    .insert(users)
    .values({ phone })
    .onConflictDoUpdate({ target: users.phone, set: { phone } })
    .returning();
  return user!;
}

export async function findUserById(db: Database, id: string): Promise<User | undefined> {
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

export async function updateUserProfile(
  db: Database,
  id: string,
  profile: Partial<Pick<User, 'name' | 'role' | 'companyName'>>,
): Promise<User | undefined> {
  const [user] = await db.update(users).set(profile).where(eq(users.id, id)).returning();
  return user;
}

export async function touchLastSeen(db: Database, id: string, at = new Date()) {
  await db.update(users).set({ lastSeenAt: at }).where(eq(users.id, id));
}

export async function findLastSeen(
  db: Database,
  ids: string[],
): Promise<{ id: string; lastSeenAt: Date | null }[]> {
  if (ids.length === 0) return [];
  return db
    .select({ id: users.id, lastSeenAt: users.lastSeenAt })
    .from(users)
    .where(inArray(users.id, ids));
}

/** Login token wala user abhi bhi hai? (account delete ke baad purana token bekaar) */
export async function isActiveUser(db: Database, id: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)));
  return !!row;
}

/** In users mein se kaun delete ho chuke (chat mein reply band karne ke liye) */
export async function findDeletedUserIds(db: Database, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, ids), isNotNull(users.deletedAt)));
  return rows.map((r) => r.id);
}

/**
 * Account delete (user ne khud maanga — DPDP erasure, Play / App Store ki shart).
 *
 * - Listings (photos, offers, views, calls cascade se) — hamesha ke liye delete
 * - Push tokens, call requests (dono taraf) — delete
 * - User row: phone / naam / role / company mita diye. Row isliye rehti hai ki doosre ki chat history
 *   mein uske bheje messages dikhte rahein (WhatsApp jaisa) — naam ki jagah "Deleted account".
 * - Usi number se dobara login = bilkul naya account.
 *
 * Returns: delete hui listing photos ke links — API unki files disk / S3 se hatati hai.
 */
export async function deleteAccount(
  db: Database,
  userId: string,
): Promise<{ photoUrls: string[] }> {
  return db.transaction(async (tx) => {
    const mine = tx.select({ id: listings.id }).from(listings).where(eq(listings.postedBy, userId));
    const photos = await tx
      .select({ url: listingMedia.url })
      .from(listingMedia)
      .where(inArray(listingMedia.listingId, mine));

    await tx
      .delete(callRequests)
      .where(or(eq(callRequests.callerId, userId), eq(callRequests.calleeId, userId)));
    await tx.delete(listings).where(eq(listings.postedBy, userId));
    await tx.delete(pushTokens).where(eq(pushTokens.userId, userId));
    await tx.delete(listingViews).where(eq(listingViews.viewerId, userId));
    // Wahi file kisi aur listing / chat photo mein bhi ho sakti hai — woh nahi mitani
    const urls = [...new Set(photos.map((p) => p.url))];
    const stillUsed = urls.length
      ? await tx
          .select({ url: listingMedia.url })
          .from(listingMedia)
          .where(inArray(listingMedia.url, urls))
          .union(
            tx
              .select({ url: sql<string>`${messages.payload}->>'mediaUrl'` })
              .from(messages)
              .where(inArray(sql`${messages.payload}->>'mediaUrl'`, urls)),
          )
      : [];
    const keep = new Set(stillUsed.map((r) => r.url));

    await tx
      .update(users)
      .set({
        // phone unique hai — mitaane ke baad bhi unique rahe, aur kabhi asli number jaisa na lage
        phone: `deleted:${userId}`,
        name: null,
        role: null,
        companyName: null,
        avatarUrl: null,
        isVerified: false,
        lastSeenAt: null,
        deletedAt: new Date(),
      })
      .where(eq(users.id, userId));
    return { photoUrls: urls.filter((u) => !keep.has(u)) };
  });
}
