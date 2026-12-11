// Rate limit (fixed window): "is key ko windowMs mein limit baar se zyada nahi".
// API aur chat gateway dono yahi use karte hain. Redis wala sabhi servers mein ek hi ginti rakhta hai,
// Memory wala sirf ek server / tests ke liye.

export interface RateRule {
  limit: number;
  windowMs: number;
}

export interface RateResult {
  allowed: boolean;
  /** Is window mein kitni baar ho chuka (is baar mila ke) */
  count: number;
  /** Window kab khatam hogi (ms mein) — 429 pe "Retry-After" */
  retryAfterMs: number;
}

export interface RateLimiter {
  hit(key: string, rule: RateRule): Promise<RateResult>;
}

const result = (count: number, rule: RateRule, ttlMs: number): RateResult => ({
  allowed: count <= rule.limit,
  count,
  retryAfterMs: Math.max(0, ttlMs),
});

/** Ek process ke andar — local dev (bina Redis) aur unit tests */
export class MemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async hit(key: string, rule: RateRule) {
    const now = this.now();
    let w = this.windows.get(key);
    if (!w || w.resetAt <= now) {
      // Purani khatam windows saaf karo, taaki map badhta na rahe
      if (this.windows.size > 10_000) {
        for (const [k, v] of this.windows) if (v.resetAt <= now) this.windows.delete(k);
      }
      w = { count: 0, resetAt: now + rule.windowMs };
      this.windows.set(key, w);
    }
    w.count += 1;
    return result(w.count, rule, w.resetAt - now);
  }
}

/** ioredis ka sirf itna hissa chahiye — is package ko Redis library pe depend nahi karna padta */
export interface RedisEval {
  eval(script: string, numKeys: number, ...args: (string | number)[]): Promise<unknown>;
}

// INCR + pehli baar pe expiry, ek hi atomic step mein (do servers ek saath ginein to bhi sahi)
const HIT_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {n, ttl}`;

export class RedisRateLimiter implements RateLimiter {
  constructor(
    private readonly redis: RedisEval,
    private readonly prefix = 'rl:',
  ) {}

  async hit(key: string, rule: RateRule) {
    const [count, ttl] = (await this.redis.eval(
      HIT_SCRIPT,
      1,
      this.prefix + key,
      rule.windowMs,
    )) as [number, number];
    return result(Number(count), rule, Number(ttl));
  }
}

/** "in 12 minutes" / "in a minute" — 429 message ke liye (English, app mein dikhta hai) */
export function retryAfterText(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 1) return 'in a minute';
  if (minutes < 60) return `in ${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? 'in an hour' : `in ${hours} hours`;
}
