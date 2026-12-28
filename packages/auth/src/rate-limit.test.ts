import { describe, expect, it } from 'vitest';
import { MemoryRateLimiter, RedisRateLimiter, retryAfterText, type RedisEval } from './rate-limit';

const rule = { limit: 3, windowMs: 60_000 };

describe('MemoryRateLimiter', () => {
  it('limit tak allow, phir block, window ke baad phir allow', async () => {
    let now = 1_000;
    const rl = new MemoryRateLimiter(() => now);
    for (let i = 1; i <= 3; i++) expect((await rl.hit('k', rule)).allowed).toBe(true);
    const blocked = await rl.hit('k', rule);
    expect(blocked).toMatchObject({ allowed: false, count: 4, retryAfterMs: 60_000 });

    now += 30_000;
    expect((await rl.hit('k', rule)).retryAfterMs).toBe(30_000);
    now += 30_000;
    expect(await rl.hit('k', rule)).toMatchObject({ allowed: true, count: 1 });
  });

  it('alag keys ki ginti alag', async () => {
    const rl = new MemoryRateLimiter();
    for (let i = 0; i < 4; i++) await rl.hit('a', rule);
    expect((await rl.hit('b', rule)).allowed).toBe(true);
  });
});

describe('RedisRateLimiter', () => {
  it('script ka jawab (count, ttl) result mein badalta hai', async () => {
    const calls: unknown[][] = [];
    const redis: RedisEval = {
      eval: async (...args) => {
        calls.push(args);
        return [4, 1500];
      },
    };
    const res = await new RedisRateLimiter(redis).hit('otp:+91', rule);
    expect(res).toEqual({ allowed: false, count: 4, retryAfterMs: 1500 });
    expect(calls[0]?.slice(1)).toEqual([1, 'rl:otp:+91', 60_000]);
  });
});

describe('retryAfterText', () => {
  it.each([
    [10_000, 'in a minute'],
    [5 * 60_000, 'in 5 minutes'],
    [60 * 60_000, 'in an hour'],
    [3 * 60 * 60_000, 'in 3 hours'],
  ])('%i ms → %s', (ms, text) => expect(retryAfterText(ms)).toBe(text));
});
