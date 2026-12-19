import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');

/** Photo kahaan save ho — abhi local disk, baad mein S3 (sirf nayi class, baaki code same) */
export interface MediaStorage {
  /** Returns public URL path, jaise `/uploads/<uuid>.jpg` */
  save(bytes: Buffer, ext: ImageExt): Promise<string>;
  /** File hatao (account delete). Na mile to chup-chaap theek; galat / bahar ka link ignore */
  remove(url: string): Promise<void>;
}

export type ImageExt = 'jpg' | 'png' | 'webp';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * File ke pehle bytes se asli type pehchano — client ka bataya mimetype bharose layak nahi.
 * Sirf jpg / png / webp; baaki sab null.
 */
export function detectImageType(bytes: Buffer): ImageExt | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpg';
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export class LocalDiskMediaStorage implements MediaStorage {
  constructor(private readonly dir: string) {}

  async save(bytes: Buffer, ext: ImageExt): Promise<string> {
    await mkdir(this.dir, { recursive: true });
    const name = `${randomUUID()}.${ext}`;
    await writeFile(path.join(this.dir, name), bytes);
    return `/uploads/${name}`;
  }

  async remove(url: string): Promise<void> {
    const name = /^\/uploads\/([\w-]+\.(?:jpe?g|png|webp))$/i.exec(url)?.[1];
    if (!name) return; // sirf apni upload folder ki seedhi file — "../" waghera kabhi nahi
    await rm(path.join(this.dir, name), { force: true });
  }
}
