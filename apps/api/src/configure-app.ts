import path from 'node:path';
import { HttpException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RateLimiter } from '@yes-broker/auth';
import { ENV } from './config/config.module';
import type { Env } from './config/env';
import { enforce, RATE_LIMITER } from './rate-limit/rate-limit';
import { RULES } from './rate-limit/rules';

// Express ke types alag package mein hain — humein bas itna chahiye
type Request = { path: string; ip?: string; body?: unknown };
type Response = {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
};
type NextFunction = (err?: unknown) => void;

/** main.ts aur e2e tests dono yahi use karte hain, taaki test wahi app chalaye jo production mein chalti hai */
export function configureApp(app: NestExpressApplication) {
  const env = app.get<Env>(ENV);
  const limiter = app.get<RateLimiter>(RATE_LIMITER);

  // Load balancer ke peeche asli user IP (rate limit isi pe)
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Har IP pe poori API ki ek limit (health check chhod ke — load balancer baar-baar bulata hai)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') return next();
    enforce(limiter, env, [RULES.apiPerIp], req, res).then(
      () => next(),
      (err: unknown) => {
        if (!(err instanceof HttpException)) return next(err);
        res.status(err.getStatus()).json({ statusCode: err.getStatus(), message: err.message });
      },
    );
  });

  app.setGlobalPrefix('v1', { exclude: ['health'] });
  // Production mein sirf apne domains (env CORS_ORIGINS); local mein sab
  app.enableCors({ origin: env.CORS_ORIGINS?.length ? env.CORS_ORIGINS : true });
  // Upload hui photos: /uploads/<uuid>.jpg (TODO: S3 + CDN)
  app.useStaticAssets(path.resolve(env.UPLOAD_DIR), {
    prefix: '/uploads/',
    dotfiles: 'deny',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      // Photo kabhi script / page ki tarah na chale
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  });
  return app;
}
