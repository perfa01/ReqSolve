/** Configurable intake channels (seeded from the original fixed set). Server-only. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { channels } from './db/schema';

/** An intake channel option (Email, Web form, …) with ordering and enabled state. */
export interface ChannelDef {
  id: string;
  key: string;
  label: string;
  enabled: boolean;
  position: number;
}

const SEED: Omit<ChannelDef, 'id'>[] = [
  { key: 'Email', label: 'Email', enabled: true, position: 0 },
  { key: 'Web form', label: 'Web form', enabled: true, position: 1 },
  { key: 'Phone', label: 'Phone', enabled: true, position: 2 },
  { key: 'Chat', label: 'Chat', enabled: true, position: 3 },
  { key: 'API', label: 'API', enabled: true, position: 4 },
];

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(channels);
  if (Number(n) === 0) await db.insert(channels).values(SEED).onConflictDoNothing();
  seeded = true;
}

/** All channels in display order (seeds the default set on first use). */
export async function listChannels(): Promise<ChannelDef[]> {
  await ensureSeeded();
  return db.select().from(channels).orderBy(asc(channels.position), asc(channels.label));
}

/** Keys of enabled channels — the choices offered for new tickets. */
export async function enabledChannelKeys(): Promise<string[]> {
  return (await listChannels()).filter((c) => c.enabled).map((c) => c.key);
}

function slugify(s: string): string {
  return s.trim().slice(0, 32) || 'Channel';
}

/** Creates a channel from a label, deriving a unique key and appending it last. */
export async function createChannel(input: { label: string }): Promise<ChannelDef> {
  await ensureSeeded();
  let key = slugify(input.label);
  const existing = new Set((await listChannels()).map((c) => c.key));
  if (existing.has(key)) key = `${key} ${Date.now().toString(36).slice(-3)}`;
  const [{ value: maxPos }] = await db.select({ value: sql<number>`coalesce(max(${channels.position}), -1)` }).from(channels);
  const [row] = await db.insert(channels).values({ key, label: input.label.trim(), enabled: true, position: Number(maxPos) + 1 }).returning();
  return row;
}

/** Updates label/enabled/position; no-op patch returns the current row. */
export async function updateChannel(id: string, patch: Partial<Pick<ChannelDef, 'label' | 'enabled' | 'position'>>): Promise<ChannelDef | null> {
  await ensureSeeded();
  const set: Record<string, unknown> = {};
  for (const k of ['label', 'enabled', 'position'] as const) if (patch[k] !== undefined) set[k] = patch[k];
  if (Object.keys(set).length === 0) { const [r] = await db.select().from(channels).where(eq(channels.id, id)); return r ?? null; }
  const [row] = await db.update(channels).set(set).where(eq(channels.id, id)).returning();
  return row ?? null;
}

/** Deletes a channel; refuses when it is the last remaining one. */
export async function deleteChannel(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  const all = await listChannels();
  if (all.length <= 1) return { ok: false, error: 'At least one channel is required.' };
  await db.delete(channels).where(eq(channels.id, id));
  return { ok: true };
}
