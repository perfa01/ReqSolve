/** Configurable ticket statuses (seeded from the original fixed set). Server-only. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { statuses, tickets } from './db/schema';
import { configScopeFilter, type DeptScope } from './access';

/** A configurable ticket status; `isOpenState` distinguishes active from terminal. */
export interface StatusDef {
  id: string;
  key: string;
  label: string;
  color: string;
  isOpenState: boolean;
  isDefault: boolean;
  position: number;
  departmentId: string | null;
}

const SEED: Omit<StatusDef, 'id' | 'departmentId'>[] = [
  { key: 'new', label: 'New', color: '#3b82f6', isOpenState: true, isDefault: true, position: 0 },
  { key: 'progress', label: 'In progress', color: '#1f8376', isOpenState: true, isDefault: false, position: 1 },
  { key: 'waiting', label: 'Waiting', color: '#b8742a', isOpenState: true, isDefault: false, position: 2 },
  { key: 'resolved', label: 'Resolved', color: '#16a34a', isOpenState: false, isDefault: false, position: 3 },
  { key: 'closed', label: 'Closed', color: '#6b7280', isOpenState: false, isDefault: false, position: 4 },
];

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(statuses);
  if (Number(n) === 0) await db.insert(statuses).values(SEED).onConflictDoNothing();
  seeded = true;
}

// `scope` defaults to 'ALL' (unscoped) so the validation/semantics helpers below
// and ticket-status validation always see the full vocabulary. The admin LIST route
// passes the viewer's scope: global statuses plus their departments' (config-scope).
/** Statuses visible within `scope`, in display order (seeds defaults on first use). */
export async function listStatuses(scope: DeptScope = 'ALL'): Promise<StatusDef[]> {
  await ensureSeeded();
  const where = configScopeFilter(scope, statuses.departmentId);
  return db.select().from(statuses).where(where).orderBy(asc(statuses.position), asc(statuses.label));
}

/** key → def, for server-side semantics (closed?, exists?). */
export async function statusMap(): Promise<Map<string, StatusDef>> {
  return new Map((await listStatuses()).map((s) => [s.key, s]));
}

/** The key new tickets start at (flagged default, else first, else 'new'). */
export async function defaultStatusKey(): Promise<string> {
  const all = await listStatuses();
  return (all.find((s) => s.isDefault) ?? all[0])?.key ?? 'new';
}

/** Valid status keys, for validating incoming values. */
export async function statusKeys(): Promise<string[]> {
  return (await listStatuses()).map((s) => s.key);
}

/** Keys of terminal (non-open) statuses — the "closed-like" set. */
export async function closedStatusKeys(): Promise<string[]> {
  return (await listStatuses()).filter((s) => !s.isOpenState).map((s) => s.key);
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'status';
}

/** A single status by id, or null. */
export async function getStatus(id: string): Promise<StatusDef | null> {
  await ensureSeeded();
  const [r] = await db.select().from(statuses).where(eq(statuses.id, id));
  return r ?? null;
}

/** Creates a status (key slugified from the label, made unique on collision);
 *  promoting to default first clears the previous default. */
export async function createStatus(input: { label: string; color: string; isOpenState: boolean; isDefault?: boolean; departmentId?: string | null }): Promise<StatusDef> {
  await ensureSeeded();
  let key = slugify(input.label);
  const existing = await statusMap();
  if (existing.has(key)) key = `${key}_${Date.now().toString(36).slice(-4)}`;
  const [{ value: maxPos }] = await db.select({ value: sql<number>`coalesce(max(${statuses.position}), -1)` }).from(statuses);
  if (input.isDefault) await db.update(statuses).set({ isDefault: false });
  const [row] = await db.insert(statuses).values({ key, label: input.label.trim(), color: input.color, isOpenState: input.isOpenState, isDefault: !!input.isDefault, position: Number(maxPos) + 1, departmentId: input.departmentId ?? null }).returning();
  return row;
}

/** Patches a status; promoting to default first clears the previous default. */
export async function updateStatus(id: string, patch: Partial<Pick<StatusDef, 'label' | 'color' | 'isOpenState' | 'isDefault' | 'position'>>): Promise<StatusDef | null> {
  await ensureSeeded();
  if (patch.isDefault) await db.update(statuses).set({ isDefault: false });
  const set: Record<string, unknown> = {};
  for (const k of ['label', 'color', 'isOpenState', 'isDefault', 'position'] as const) if (patch[k] !== undefined) set[k] = patch[k];
  if (Object.keys(set).length === 0) { const [r] = await db.select().from(statuses).where(eq(statuses.id, id)); return r ?? null; }
  const [row] = await db.update(statuses).set(set).where(eq(statuses.id, id)).returning();
  return row ?? null;
}

/** Deletes a status, refusing if it's the default or still in use by tickets. */
export async function deleteStatus(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  const [s] = await db.select().from(statuses).where(eq(statuses.id, id));
  if (!s) return { ok: false, error: 'Not found.' };
  if (s.isDefault) return { ok: false, error: 'Cannot delete the default status. Make another the default first.' };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(tickets).where(eq(tickets.status, s.key));
  if (Number(n) > 0) return { ok: false, error: `${n} ticket(s) still use “${s.label}”. Reassign them first.` };
  await db.delete(statuses).where(eq(statuses.id, id));
  return { ok: true };
}
