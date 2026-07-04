/**
 * At-rest encryption for sensitive settings (API keys, mail passwords, OAuth tokens).
 *
 * Uses AES-256-GCM with a key from ENCRYPTION_KEY (32 bytes, base64 or hex, e.g.
 * `openssl rand -base64 32`). Encrypted values are tagged `enc:v1:...` so reads
 * can transparently pass through any legacy plaintext — no migration needed.
 *
 * ENCRYPTION_KEY is REQUIRED to store secrets: if it's unset, `encryptSecret`
 * THROWS rather than silently persisting plaintext (a DB leak would otherwise
 * expose credentials). Callers check `isEncryptionConfigured()` up front and
 * surface a clear error. Reading legacy plaintext still works without a key.
 */

import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

const PREFIX = 'enc:v1:';

/** True when a usable ENCRYPTION_KEY is configured (so secrets can be stored). */
export function isEncryptionConfigured(): boolean {
  return !!(process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.trim());
}

function key(): Buffer | null {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) return null;
  // Accept base64 or hex; otherwise derive 32 bytes via SHA-256 of the passphrase.
  let buf: Buffer;
  if (/^[A-Za-z0-9+/]+=*$/.test(raw) && Buffer.from(raw, 'base64').length === 32) buf = Buffer.from(raw, 'base64');
  else if (/^[0-9a-fA-F]{64}$/.test(raw)) buf = Buffer.from(raw, 'hex');
  else buf = createHash('sha256').update(raw).digest();
  return buf;
}

/**
 * Encrypts a secret for storage. Null/empty pass through unchanged. Throws when
 * ENCRYPTION_KEY is not set — ReqSolve never persists a secret in plaintext.
 */
export function encryptSecret(plain: string | null | undefined): string | null {
  if (!plain) return plain ?? null;
  const k = key();
  if (!k) throw new Error('ENCRYPTION_KEY is not set — refusing to store a secret in plaintext. Set ENCRYPTION_KEY (see .env.example).');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', k, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + [iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join(':');
}

/** Decrypts a stored secret. Legacy plaintext (no prefix) is returned as-is. */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return stored ?? null;
  if (!stored.startsWith(PREFIX)) return stored; // legacy plaintext
  const k = key();
  if (!k) {
    console.error('[reqsolve] cannot decrypt a secret: ENCRYPTION_KEY is not set.');
    return null;
  }
  try {
    const [ivB64, tagB64, dataB64] = stored.slice(PREFIX.length).split(':');
    const decipher = createDecipheriv('aes-256-gcm', k, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
  } catch (e) {
    console.error('[reqsolve] failed to decrypt a secret (wrong ENCRYPTION_KEY?):', (e as Error).message);
    return null;
  }
}
