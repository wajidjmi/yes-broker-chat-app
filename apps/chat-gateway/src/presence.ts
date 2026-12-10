import type { Redis } from 'ioredis';

/**
 * Kaun online hai. Ek user ke kai devices (phone + web + desktop) ho sakte hain —
 * user tab tak online hai jab tak uska koi bhi connection khula hai.
 */
export interface PresenceStore {
  /** true = user abhi-abhi online hua (pehla connection) */
  connect(userId: string): Promise<boolean>;
  /** true = user abhi-abhi offline hua (aakhri connection band) */
  disconnect(userId: string): Promise<boolean>;
  onlineUserIds(userIds: string[]): Promise<Set<string>>;
}

/** Sirf ek server ya tests ke liye */
export class MemoryPresenceStore implements PresenceStore {
  private readonly counts = new Map<string, number>();

  async connect(userId: string) {
    const next = (this.counts.get(userId) ?? 0) + 1;
    this.counts.set(userId, next);
    return next === 1;
  }

  async disconnect(userId: string) {
    const next = (this.counts.get(userId) ?? 0) - 1;
    if (next > 0) {
      this.counts.set(userId, next);
      return false;
    }
    this.counts.delete(userId);
    return true;
  }

  async onlineUserIds(userIds: string[]) {
    return new Set(userIds.filter((id) => this.counts.has(id)));
  }
}

const key = (userId: string) => `presence:conn:${userId}`;
// Server crash ho jaaye to count atka na rahe — TODO(Phase 3): heartbeat-based presence
const STALE_AFTER_SECONDS = 6 * 60 * 60;

/** Saare gateway servers ek hi Redis share karte hain — isliye kisi bhi server se sahi status milta hai */
export class RedisPresenceStore implements PresenceStore {
  constructor(private readonly redis: Redis) {}

  async connect(userId: string) {
    const [[, count]] = (await this.redis
      .multi()
      .incr(key(userId))
      .expire(key(userId), STALE_AFTER_SECONDS)
      .exec()) as [[Error | null, number]];
    return count === 1;
  }

  async disconnect(userId: string) {
    const count = await this.redis.decr(key(userId));
    if (count > 0) return false;
    await this.redis.del(key(userId));
    return true;
  }

  async onlineUserIds(userIds: string[]) {
    if (userIds.length === 0) return new Set<string>();
    const counts = await this.redis.mget(userIds.map(key));
    return new Set(userIds.filter((_, i) => Number(counts[i] ?? 0) > 0));
  }
}
