import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, inject } from 'vitest';
import { createDb, MIGRATIONS_DIR, type Database } from '../src';

// 0002/0003 (multi-type listings): purani listing (ek listing_type + price) ka data naye
// format (listing_offers + property_types) mein bina khoye pahunchta hai — local DB wale users ke liye.

const sqlFiles = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const statements = (file: string) =>
  readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean);

let admin: Database;
let db: Database | undefined;
afterAll(async () => {
  await db?.$client.end();
  await admin?.$client.end();
});

async function runFiles(target: Database, files: string[]) {
  for (const f of files) for (const s of statements(f)) await target.$client.query(s);
}

describe('migration 0002/0003: listing data copy', () => {
  it('purani sale listing → ek offer (price, rate, deposit) + property_types', async () => {
    const url = new URL(inject('databaseUrl'));
    admin = createDb(url.toString(), { max: 1 });
    const name = `mig_${Date.now()}`;
    await admin.$client.query(`CREATE DATABASE ${name}`);
    url.pathname = `/${name}`;
    db = createDb(url.toString(), { max: 1 });

    const before = sqlFiles.filter((f) => f < '0002');
    const after = sqlFiles.filter((f) => f >= '0002');
    expect(after.slice(0, 2).map((f) => f.slice(0, 4))).toEqual(['0002', '0003']);
    await runFiles(db, before);

    const {
      rows: [user],
    } = await db.$client.query(
      `INSERT INTO users (phone, role) VALUES ('+919111111111', 'broker') RETURNING id`,
    );
    await db.$client.query(
      `INSERT INTO listings (posted_by, listing_type, property_type, title, area_value, area_unit, area_kind,
         area_sqft, price, price_per_sqft, security_deposit, location, address, locality, city, pincode)
       VALUES ($1, 'rent', 'flat', '2 BHK old listing', 1000, 'sqft', 'carpet', 1000, 30000, 30, 60000,
         ST_SetSRID(ST_MakePoint(77.06, 28.44), 4326), 'Old address', 'Sector 45', 'Gurugram', '122003')`,
      [user.id],
    );

    await runFiles(db, after);

    const { rows: offers } = await db.$client.query(
      `SELECT listing_type, price::int, price_per_sqft, security_deposit::int, sort_order FROM listing_offers`,
    );
    expect(offers).toEqual([
      {
        listing_type: 'rent',
        price: 30000,
        price_per_sqft: 30,
        security_deposit: 60000,
        sort_order: 0,
      },
    ]);
    const { rows: listing } = await db.$client.query(
      `SELECT property_types::text[] AS t FROM listings`,
    );
    expect(listing).toEqual([{ t: ['flat'] }]);
  });
});
