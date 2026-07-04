/** Help topics — categorize incoming requests and apply routing defaults.
 * Server-only. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { helpTopics } from './db/schema';
import { configScopeFilter, type DeptScope } from './access';

/** A help topic: a request category that carries routing defaults (department, priority). */
export interface HelpTopicDef {
  id: string;
  name: string;
  departmentId: string | null;
  defaultPriority: string;
  isActive: boolean;
  position: number;
}

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(helpTopics);
  if (Number(n) === 0) {
    await db.insert(helpTopics).values([
      { name: 'General question', defaultPriority: 'normal', position: 0 },
      { name: 'Technical issue', defaultPriority: 'high', position: 1 },
      { name: 'Billing', defaultPriority: 'normal', position: 2 },
    ]).onConflictDoNothing();
  }
  seeded = true;
}

function toTopic(r: typeof helpTopics.$inferSelect): HelpTopicDef {
  return { id: r.id, name: r.name, departmentId: r.departmentId ?? null, defaultPriority: r.defaultPriority, isActive: r.isActive, position: r.position };
}

// Department-scoped: global (shared) topics plus the viewer's departments'.
// Defaults to 'ALL' (unscoped) so the unauthenticated public web form still sees
// every active topic.
export async function listHelpTopics(scope: DeptScope = 'ALL'): Promise<HelpTopicDef[]> {
  await ensureSeeded();
  const where = configScopeFilter(scope, helpTopics.departmentId);
  return (await db.select().from(helpTopics).where(where).orderBy(asc(helpTopics.position), asc(helpTopics.name))).map(toTopic);
}

/** Active topics only (what the public web form and new-ticket pickers offer). */
export async function listActiveHelpTopics(scope: DeptScope = 'ALL'): Promise<HelpTopicDef[]> {
  return (await listHelpTopics(scope)).filter((t) => t.isActive);
}

/** A single help topic by id, or null if unknown. */
export async function getHelpTopic(id: string): Promise<HelpTopicDef | null> {
  await ensureSeeded();
  const [r] = await db.select().from(helpTopics).where(eq(helpTopics.id, id));
  return r ? toTopic(r) : null;
}

/** Creates a help topic, appending it after the current last position. */
export async function createHelpTopic(input: { name: string; departmentId?: string | null; defaultPriority?: string }): Promise<HelpTopicDef> {
  await ensureSeeded();
  const [{ value: maxPos }] = await db.select({ value: sql<number>`coalesce(max(${helpTopics.position}), -1)` }).from(helpTopics);
  const [r] = await db.insert(helpTopics).values({
    name: input.name.trim(),
    departmentId: input.departmentId ?? null,
    defaultPriority: input.defaultPriority ?? 'normal',
    position: Number(maxPos) + 1,
  }).returning();
  return toTopic(r);
}

/** Applies a partial patch to a help topic (no-op patch returns it unchanged). */
export async function updateHelpTopic(id: string, patch: { name?: string; departmentId?: string | null; defaultPriority?: string; isActive?: boolean; position?: number }): Promise<HelpTopicDef | null> {
  await ensureSeeded();
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name.trim();
  if (patch.departmentId !== undefined) set.departmentId = patch.departmentId;
  if (patch.defaultPriority !== undefined) set.defaultPriority = patch.defaultPriority;
  if (patch.isActive !== undefined) set.isActive = patch.isActive;
  if (patch.position !== undefined) set.position = patch.position;
  if (Object.keys(set).length === 0) return getHelpTopic(id);
  const [r] = await db.update(helpTopics).set(set).where(eq(helpTopics.id, id)).returning();
  return r ? toTopic(r) : null;
}

/** Permanently removes a help topic. */
export async function deleteHelpTopic(id: string): Promise<{ ok: boolean }> {
  await ensureSeeded();
  await db.delete(helpTopics).where(eq(helpTopics.id, id));
  return { ok: true };
}
