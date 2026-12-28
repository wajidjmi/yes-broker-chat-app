import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { pushTokens } from '../schema';

/** Login ke baad phone apna token bhejta hai — pehle kisi aur user ka tha to ab is user ka */
export async function savePushToken(
  db: Database,
  userId: string,
  token: string,
  platform: string,
): Promise<void> {
  await db
    .insert(pushTokens)
    .values({ token, userId, platform })
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { userId, platform, updatedAt: new Date() },
    });
}

/** Logout pe — sirf apna token hata sakta hai */
export async function deletePushToken(db: Database, userId: string, token: string): Promise<void> {
  await db
    .delete(pushTokens)
    .where(and(eq(pushTokens.token, token), eq(pushTokens.userId, userId)));
}

/** Expo ne bola "DeviceNotRegistered" (app uninstall) — aage mat bhejo */
export async function deletePushTokens(db: Database, tokens: string[]): Promise<void> {
  if (tokens.length) await db.delete(pushTokens).where(inArray(pushTokens.token, tokens));
}

export async function pushTokensFor(
  db: Database,
  userIds: string[],
): Promise<{ userId: string; token: string }[]> {
  if (!userIds.length) return [];
  return db
    .select({ userId: pushTokens.userId, token: pushTokens.token })
    .from(pushTokens)
    .where(inArray(pushTokens.userId, userIds));
}
