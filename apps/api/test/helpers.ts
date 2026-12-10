import 'reflect-metadata';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { uniqueTestPhone } from '@yes-broker/db/testing';
import type { AuthResponse } from '@yes-broker/schemas';
import request from 'supertest';
import { inject } from 'vitest';
import { AppModule } from '../src/app.module';
import { DEV_OTP } from '../src/auth/otp.provider';
import { ENV } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';
import { configureApp } from '../src/configure-app';

/** Asli DB ke saath poori API (integration tests). Photos ek temp folder mein jaati hain. */
export async function createTestApp(): Promise<NestExpressApplication> {
  const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: inject('databaseUrl'),
    JWT_SECRET: 'x'.repeat(32),
    UPLOAD_DIR: mkdtempSync(path.join(tmpdir(), 'yb-uploads-')),
  });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue(env)
    .compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>({ logger: false }),
  );
  await app.init();
  return app;
}

export type TestUser = AuthResponse & { auth: { Authorization: string } };

/** OTP flow se naya user (dev OTP) */
export async function login(
  app: NestExpressApplication,
  phone = uniqueTestPhone(),
): Promise<TestUser> {
  const http = request(app.getHttpServer());
  await http.post('/v1/auth/otp/request').send({ phone }).expect(200);
  const res = await request(app.getHttpServer())
    .post('/v1/auth/otp/verify')
    .send({ phone, otp: DEV_OTP })
    .expect(200);
  const body = res.body as AuthResponse;
  return { ...body, auth: { Authorization: `Bearer ${body.accessToken}` } };
}

export { TINY_PNG } from './fixtures';
