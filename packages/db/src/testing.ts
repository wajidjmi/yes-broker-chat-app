import type {} from 'vitest';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { createDb, runMigrations } from './client';

export const POSTGIS_IMAGE = 'postgis/postgis:17-3.5';

export interface TestDatabase {
  url: string;
  stop: () => Promise<unknown>;
}

/**
 * Integration tests ke liye asli PostGIS DB (Docker) start karke migrations lagata hai.
 * Vitest globalSetup se ek baar chalao — har test file ke liye naya container mat banao.
 */
export async function startTestDatabase(): Promise<TestDatabase> {
  // Official PostGIS image sirf amd64 hai — Apple Silicon pe emulation se chalta hai
  const container = await new PostgreSqlContainer(POSTGIS_IMAGE)
    .withPlatform('linux/amd64')
    .start();
  const url = container.getConnectionUri();
  const db = createDb(url, { max: 1 });
  try {
    await runMigrations(db);
  } finally {
    await db.$client.end();
  }
  return { url, stop: () => container.stop() };
}

let phoneCounter = 0;
/** Har call pe naya valid Indian number (tests ke beech clash na ho) */
export function uniqueTestPhone(): string {
  phoneCounter += 1;
  const n = (Date.now() % 1e6) * 1000 + phoneCounter;
  return `+919${String(n % 1e9).padStart(9, '0')}`;
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

/**
 * Vitest globalSetup — kisi bhi package mein:
 *   export { testDatabaseGlobalSetup as default } from '@yes-broker/db/testing';
 * Tests mein URL: inject('databaseUrl')
 */
export async function testDatabaseGlobalSetup(project: {
  provide: (key: 'databaseUrl', value: string) => void;
}): Promise<() => Promise<unknown>> {
  const database = await startTestDatabase();
  project.provide('databaseUrl', database.url);
  return () => database.stop();
}
