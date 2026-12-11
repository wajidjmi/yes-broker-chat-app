import type { MyProfile, PublicUser } from '@yes-broker/schemas';
import { eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { users, type User } from '../schema';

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
