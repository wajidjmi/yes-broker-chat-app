import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/db', JWT_SECRET: 'x'.repeat(32) };

describe('loadEnv', () => {
  it('defaults lagata hai aur PORT ko number banata hai', () => {
    expect(loadEnv({ ...base, PORT: '5000' })).toEqual({
      ...base,
      NODE_ENV: 'development',
      HOST: '0.0.0.0',
      PORT: 5000,
      OTP_PROVIDER: 'dev',
      CALL_PROVIDER: 'dev',
      UPLOAD_DIR: 'uploads',
      DATABASE_POOL_MAX: 10,
      TRUST_PROXY: 0,
    });
  });

  it('DATABASE_URL na ho to saaf error deta hai', () => {
    expect(() => loadEnv({ JWT_SECRET: base.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it('chhota JWT_SECRET reject karta hai', () => {
    expect(() => loadEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('production mein dev OTP / dev calls allowed nahi', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/OTP_PROVIDER/);
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/CALL_PROVIDER/);
  });

  it('production mein Redis, CORS domains aur asli JWT secret zaroori', () => {
    const prod = { ...base, NODE_ENV: 'production' };
    expect(() => loadEnv(prod)).toThrow(/REDIS_URL/);
    expect(() => loadEnv(prod)).toThrow(/CORS_ORIGINS/);
    expect(() =>
      loadEnv({ ...prod, JWT_SECRET: 'local-dev-secret-change-me-0123456789abcdef' }),
    ).toThrow(/real JWT_SECRET/);
  });

  it('CORS_ORIGINS comma se list banti hai', () => {
    expect(loadEnv({ ...base, CORS_ORIGINS: 'https://a.in, https://b.in,' }).CORS_ORIGINS).toEqual([
      'https://a.in',
      'https://b.in',
    ]);
  });
});
