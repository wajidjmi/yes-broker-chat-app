import type { INestApplication } from '@nestjs/common';

/** main.ts aur e2e tests dono yahi use karte hain, taaki test wahi app chalaye jo production mein chalti hai */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  // TODO(Phase 3): production mein sirf apne domains allow karo
  app.enableCors();
  return app;
}
