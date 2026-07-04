/** Per-agent saved inbox views (a named filter set). Always scoped to the owner. Server-only. */

import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { db } from './db';
import { savedViews } from './db/schema';

/** A stored inbox filter: a built-in chip plus optional priority/type/status refinements. */
export interface SavedViewFilters {
  chip?: string;
  priority?: string;
  type?: string;
  status?: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: SavedViewFilters;
  position: number;
}

function toView(r: typeof savedViews.$inferSelect): SavedView {
  return { id: r.id, name: r.name, filters: (r.filters as SavedViewFilters) ?? {}, position: r.position };
}

export async function listSavedViews(userId: string): Promise<SavedView[]> {
  const rows = await db
    .select()
    .from(savedViews)
    .where(eq(savedViews.userId, userId))
    .orderBy(asc(savedViews.position), asc(savedViews.createdAt));
  return rows.map(toView);
}

export async function createSavedView(userId: string, name: string, filters: SavedViewFilters): Promise<SavedView> {
  const clean: SavedViewFilters = {
    chip: typeof filters.chip === 'string' ? filters.chip : undefined,
    priority: typeof filters.priority === 'string' && filters.priority ? filters.priority : undefined,
    type: filters.type === 'ticket' || filters.type === 'antrag' ? filters.type : undefined,
    status: typeof filters.status === 'string' && filters.status ? filters.status : undefined,
  };
  const [row] = await db.insert(savedViews).values({ userId, name: name.trim().slice(0, 60), filters: clean }).returning();
  return toView(row);
}

/** Deletes a saved view, but only if it belongs to the requesting user. */
export async function deleteSavedView(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(savedViews)
    .where(and(eq(savedViews.id, id), eq(savedViews.userId, userId)))
    .returning({ id: savedViews.id });
  return rows.length > 0;
}
