import { RedisContainer } from '@testcontainers/redis';
import { testDatabaseGlobalSetup } from '@yes-broker/db/testing';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    redisUrl: string;
  }
}

/** Asli PostGIS + asli Redis — dono ek baar start, saare tests share karte hain */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const [stopDb, redis] = await Promise.all([
    testDatabaseGlobalSetup(project),
    new RedisContainer('redis:7-alpine').start(),
  ]);
  project.provide('redisUrl', redis.getConnectionUrl());
  return async () => {
    await Promise.all([stopDb(), redis.stop()]);
  };
}
