import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Global,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Module,
  OnApplicationShutdown,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  MemoryRateLimiter,
  RedisRateLimiter,
  retryAfterText,
  type AccessTokenClaims,
  type RateLimiter,
  type RateRule,
} from '@yes-broker/auth';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';

export const RATE_LIMITER = Symbol('RATE_LIMITER');
const RATE_LIMITS = Symbol('RATE_LIMITS');

/** Guard / middleware ko request ka itna hissa chahiye */
export interface RateLimitRequest {
  ip?: string;
  body?: unknown;
  user?: AccessTokenClaims;
}

interface ResponseLike {
  setHeader(name: string, value: string): void;
}

export interface RateLimitRule extends RateRule {
  /** Redis key ka hissa + logs: "otp-request:phone" */
  name: string;
  /** Kis cheez pe ginti (IP, user, phone). undefined = ye rule is request pe nahi lagta */
  key: (req: RateLimitRequest, env: Pick<Env, 'NODE_ENV'>) => string | undefined;
  /** App mein dikhne wala message (English). "{retry}" = "in 5 minutes" */
  message: string;
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * IP wale rules ke liye key. Local dev / tests mein localhost pe IP limit nahi —
 * E2E ek hi computer se dozens users login karta hai. Production mein sab pe lagta hai.
 */
export const clientIp = (req: RateLimitRequest, env: Pick<Env, 'NODE_ENV'>) => {
  if (!req.ip) return undefined;
  if (env.NODE_ENV !== 'production' && LOOPBACK.has(req.ip)) return undefined;
  return req.ip;
};

/** Saare rules check karo; pehla jo toota uska 429 (Retry-After header ke saath) */
export async function enforce(
  limiter: RateLimiter,
  env: Pick<Env, 'NODE_ENV'>,
  rules: RateLimitRule[],
  req: RateLimitRequest,
  res: ResponseLike,
) {
  for (const rule of rules) {
    const id = rule.key(req, env);
    if (!id) continue;
    const r = await limiter.hit(`${rule.name}:${id}`, rule);
    if (!r.allowed) {
      res.setHeader('Retry-After', String(Math.ceil(r.retryAfterMs / 1000)));
      throw new HttpException(
        rule.message.replace('{retry}', retryAfterText(r.retryAfterMs)),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(RATE_LIMITER) private readonly limiter: RateLimiter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext) {
    const rules = this.reflector.get<RateLimitRule[] | undefined>(
      RATE_LIMITS,
      context.getHandler(),
    );
    if (!rules?.length) return true;
    const http = context.switchToHttp();
    await enforce(this.limiter, this.env, rules, http.getRequest(), http.getResponse());
    return true;
  }
}

/**
 * Route pe limit: `@RateLimit(RULES.otpRequestPhone, …)`.
 * Method pe lagao — class ke AuthGuard ke baad chalta hai, isliye `req.user` mil jaata hai.
 */
export const RateLimit = (...rules: RateLimitRule[]) =>
  applyDecorators(SetMetadata(RATE_LIMITS, rules), UseGuards(RateLimitGuard));

@Injectable()
class RedisShutdown implements OnApplicationShutdown {
  constructor(@Inject(RATE_LIMITER) private readonly limiter: RateLimiter & { redis?: Redis }) {}

  async onApplicationShutdown() {
    await this.limiter.redis?.quit();
  }
}

/** Redis ho to sab API servers ki ek ginti; local bina Redis = memory (production mein env hi nahi maanta) */
function createLimiter(env: Env): RateLimiter & { redis?: Redis } {
  if (!env.REDIS_URL) return new MemoryRateLimiter();
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 });
  redis.on('error', (err) => new Logger('RateLimit').warn(`Redis: ${err.message}`));
  return Object.assign(new RedisRateLimiter(redis), { redis });
}

@Global()
@Module({
  providers: [
    { provide: RATE_LIMITER, inject: [ENV], useFactory: createLimiter },
    RateLimitGuard,
    RedisShutdown,
  ],
  exports: [RATE_LIMITER, RateLimitGuard],
})
export class RateLimitModule {}
