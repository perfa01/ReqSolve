/** Configurable ticket priorities (seeded from the original fixed set). Server-only. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { priorities, tickets } from './db/schema';

/** A configurable ticket priority level. */
export interface PriorityDef {
  id: string;
  key: string;
  label: string;
  color: string;
  isDefault: boolean;
  position: number;
}

const SEED: Omit<PriorityDef, 'id'>[] = [
  { key: 'urgent', label: 'Urgent', color: '#dc2626', isDefault: false, position: 0 },
  { key: 'high', label: 'High', color: '#ea7317', isDefault: false, position: 1 },
  { key: 'normal', label: 'Normal', color: '#4e5867', isDefault: true, position: 2 },
  { key: 'low', label: 'Low', color: '#9aa3af', isDefault: false, position: 3 },
];

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(priorities);
  if (Number(n) === 0) await db.insert(priorities).values(SEED).onConflictDoNothing();
  seeded = true;
}

/** All priorities in display order (seeds the defaults on first use). */
export async function listPriorities(): Promise<PriorityDef[]> {
  await ensureSeeded();
  return db.select().from(priorities).orderBy(asc(priorities.position), asc(priorities.label));
}

/** Valid priority keys, for validating incoming values. */
export async function priorityKeys(): Promise<string[]> {
  return (await listPriorities()).map((p) => p.key);
}

/** The key new tickets get (flagged default, else 'normal', else first). */
export async function defaultPriorityKey(): Promise<string> {
  const all = await listPriorities();
  return (all.find((p) => p.isDefault) ?? all.find((p) => p.key === 'normal') ?? all[0])?.key ?? 'normal';
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'priority';
}

/** Creates a priority (key slugified from the label, made unique on collision). */
export async function createPriority(input: { label: string; color: string; isDefault?: boolean }): Promise<PriorityDef> {
  await ensureSeeded();
  let key = slugify(input.label);
  const existing = new Set((await listPriorities()).map((p) => p.key));
  if (existing.has(key)) key = `${key}_${Date.now().toString(36).slice(-4)}`;
  const [{ value: maxPos }] = await db.select({ value: sql<number>`coalesce(max(${priorities.position}), -1)` }).from(priorities);
  if (input.isDefault) await db.update(priorities).set({ isDefault: false });
  const [row] = await db.insert(priorities).values({ key, label: input.label.trim(), color: input.color, isDefault: !!input.isDefault, position: Number(maxPos) + 1 }).returning();
  return row;
}

/** Patches a priority; promoting to default first clears the previous default. */
export async function updatePriority(id: string, patch: Partial<Pick<PriorityDef, 'label' | 'color' | 'isDefault' | 'position'>>): Promise<PriorityDef | null> {
  await ensureSeeded();
  if (patch.isDefault) await db.update(priorities).set({ isDefault: false });
  const set: Record<string, unknown> = {};
  for (const k of ['label', 'color', 'isDefault', 'position'] as const) if (patch[k] !== undefined) set[k] = patch[k];
  if (Object.keys(set).length === 0) { const [r] = await db.select().from(priorities).where(eq(priorities.id, id)); return r ?? null; }
  const [row] = await db.update(priorities).set(set).where(eq(priorities.id, id)).returning();
  return row ?? null;
}

/** Deletes a priority, refusing if it's the default or still in use by tickets. */
export async function deletePriority(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  const [p] = await db.select().from(priorities).where(eq(priorities.id, id));
  if (!p) return { ok: false, error: 'Not found.' };
  if (p.isDefault) return { ok: false, error: 'Cannot delete the default priority. Make another the default first.' };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(tickets).where(eq(tickets.priority, p.key));
  if (Number(n) > 0) return { ok: false, error: `${n} ticket(s) still use “${p.label}”. Reassign them first.` };
  await db.delete(priorities).where(eq(priorities.id, id));
  return { ok: true };
}
