/**
 * File storage abstraction. Local disk by default (UPLOADS_DIR); the interface
 * is deliberately small so an S3-compatible backend can be dropped in later
 * without touching call sites. Server-only.
 */

import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Minimal blob-store contract; storagePath is an opaque key returned by save(). */
export interface StorageBackend {
  save(buffer: Buffer, filename: string): Promise<string>; // returns an opaque storagePath
  read(storagePath: string): Promise<Buffer>;
  remove(storagePath: string): Promise<void>;
}

function safeExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return /^\.[a-z0-9]{1,12}$/.test(ext) ? ext : '';
}

class LocalDiskStorage implements StorageBackend {
  private base = process.env.UPLOADS_DIR || path.join(process.cwd(), 'data', 'uploads');

  private resolve(storagePath: string): string {
    // storagePath is relative; guard against traversal.
    const full = path.resolve(this.base, storagePath);
    if (!full.startsWith(path.resolve(this.base))) throw new Error('Invalid storage path');
    return full;
  }

  async save(buffer: Buffer, filename: string): Promise<string> {
    // Shard by date to keep directories small; random name to avoid collisions.
    const d = new Date();
    const dir = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const rel = `${dir}/${randomUUID()}${safeExt(filename)}`;
    const full = this.resolve(rel);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buffer);
    return rel;
  }

  async read(storagePath: string): Promise<Buffer> {
    return readFile(this.resolve(storagePath));
  }

  async remove(storagePath: string): Promise<void> {
    await unlink(this.resolve(storagePath)).catch(() => {});
  }
}

let backend: StorageBackend | null = null;
/** Returns the process-wide storage backend (lazily created local-disk default). */
export function storage(): StorageBackend {
  if (!backend) backend = new LocalDiskStorage();
  return backend;
}

/** Stable content hash (handy for future dedup / integrity checks). */
export function contentHash(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}
