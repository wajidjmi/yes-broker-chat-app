import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

export function createDb(
  connectionString: string,
  poolConfig: Omit<PoolConfig, 'connectionString'> = {},
) {
  const pool = new Pool({ connectionString, max: 10, ...poolConfig });
  return drizzle(pool, { schema });
}

export type Database = ReturnType<typeof createDb>;

export async function runMigrations(db: Database) {
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}
