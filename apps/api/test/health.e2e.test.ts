import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module';
import { ENV } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';
import { configureApp } from '../src/configure-app';
import { DB } from '../src/db/db.module';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://unused',
  JWT_SECRET: 'x'.repeat(32),
});

async function createApp(execute: () => Promise<unknown>) {
  const fakeDb = { execute: vi.fn(execute), $client: { end: vi.fn() } };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue(testEnv)
    .overrideProvider(DB)
    .useValue(fakeDb)
    .compile();
  const app = configureApp(moduleRef.createNestApplication<NestExpressApplication>());
  await app.init();
  return app;
}

describe('GET /health', () => {
  let app: NestExpressApplication | undefined;
  afterEach(async () => app?.close());

  it('DB chal raha ho to 200 deta hai', async () => {
    app = await createApp(async () => ({ rows: [] }));
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('DB down ho to 503 deta hai (load balancer traffic hata dega)', async () => {
    app = await createApp(async () => {
      throw new Error('connection refused');
    });
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toMatchObject({ status: 'error', db: 'down' });
  });

  it('health pe v1 prefix nahi lagta', async () => {
    app = await createApp(async () => ({ rows: [] }));
    await request(app.getHttpServer()).get('/v1/health').expect(404);
  });
});
