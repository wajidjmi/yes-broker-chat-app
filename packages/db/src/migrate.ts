import { createDb, runMigrations } from './client';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL set nahi hai');
  const db = createDb(url, { max: 1 });
  try {
    await runMigrations(db);
    console.log('Migrations applied ✔');
  } finally {
    await db.$client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
