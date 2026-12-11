import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createDb } from './client';
import { hideE2eListings, seedDemo, type DemoPhotos, type PhotoTag } from './seed/demo';

// `pnpm db:seed` — demo listings (photos ke saath). `pnpm db:seed --hide-e2e` = E2E test listings bhi feed se hatao.
// Photos: packages/db/seed/photos/<tag>-<n>.jpg (tag = flat, villa, house, plot, shop, office, pg)
// → API ke uploads folder mein copy, listing mein /uploads/demo-… link.

const PHOTO_DIR = resolve(__dirname, '../seed/photos');
const UPLOAD_DIR = resolve(__dirname, '../../../apps/api', process.env.UPLOAD_DIR ?? 'uploads');

function copyPhotos(): DemoPhotos {
  if (!existsSync(PHOTO_DIR)) return {};
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const photos: DemoPhotos = {};
  for (const file of readdirSync(PHOTO_DIR).sort()) {
    if (!/\.(jpe?g|png|webp)$/i.test(file)) continue;
    const name = `demo-${file.toLowerCase()}`;
    copyFileSync(join(PHOTO_DIR, file), join(UPLOAD_DIR, name));
    const tag = file.split('-')[0]!.toLowerCase() as PhotoTag;
    (photos[tag] ??= []).push(`/uploads/${name}`);
  }
  return photos;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL set nahi hai');
  const db = createDb(url, { max: 1 });
  try {
    const photos = copyPhotos();
    const count = Object.values(photos).flat().length;
    const ids = await seedDemo(db, photos);
    console.log(
      `Demo listings: ${ids.length} ✔ (photos: ${count}${count ? '' : ` — ${PHOTO_DIR} khaali hai`})`,
    );
    if (process.argv.includes('--hide-e2e')) {
      console.log(`E2E test listings hataayi: ${await hideE2eListings(db)}`);
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
