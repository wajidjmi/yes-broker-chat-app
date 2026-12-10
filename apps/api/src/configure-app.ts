import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ENV } from './config/config.module';
import type { Env } from './config/env';

/** main.ts aur e2e tests dono yahi use karte hain, taaki test wahi app chalaye jo production mein chalti hai */
export function configureApp(app: NestExpressApplication) {
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  // TODO(Phase 3): production mein sirf apne domains allow karo
  app.enableCors();
  // Upload hui photos: /uploads/<uuid>.jpg (TODO: S3 + CDN)
  app.useStaticAssets(path.resolve(app.get<Env>(ENV).UPLOAD_DIR), {
    prefix: '/uploads/',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });
  return app;
}
