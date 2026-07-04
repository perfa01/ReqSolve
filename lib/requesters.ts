/** Requesters = the people who submit tickets (customers/end users). Server-only. */

import 'server-only';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './db';
import { requesters, tickets } from './db/schema';
import { type DeptScope } from './access';

/** A requester as shown in the directory, with their accessible-ticket count. */
export interface RequesterClient {
  id: string;
  name: string;
  email: string;
  org: string | null;
  notes: string | null;
  ticketCount: number;
  createdAt: string;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Records the person behind a ticket. Requesters are keyed by email, so a repeat
 * sender is matched (and their display name refreshed) rather than duplicated.
 * Returns the requester id, or null when there's no email to key on.
 */
export async function upsertRequester(
  client: Tx | typeof db,
  input: { name: string; email?: string | null },
): Promise<string | null> {
  const email = input.email?.trim().toLowerCase();
  if (!email) return null;
  const name = input.name?.trim() || email;
  const [row] = await client
    .insert(requesters)
    .values({ name, email })
    .onConflictDoUpdate({ target: requesters.email, set: { name } })
    .returning({ id: requesters.id });
  return row?.id ?? null;
}

const selectCols = {
  id: requesters.id,
  name: requesters.name,
  email: requesters.email,
  org: requesters.org,
  notes: requesters.notes,
  createdAt: requesters.createdAt,
  ticketCount: sql<number>`count(${tickets.id})::int`,
};

/**
 * Lists requesters within the viewer's department scope. A requester is visible
 * only if they have at least one ticket in one of the viewer's departments
 * (System Admin sees everyone); the ticket count reflects ONLY accessible tickets,
 * so a member never learns a person also has tickets in other departments.
 */
export async function listRequesters(q: string | undefined, scope: DeptScope): Promise<RequesterClient[]> {
  if (scope !== 'ALL' && scope.length === 0) return []; // member of nothing sees no requesters
  const search = q?.trim() ? or(ilike(requesters.name, `%${q.trim()}%`), ilike(requesters.email, `%${q.trim()}%`)) : undefined;
  const rows =
    scope === 'ALL'
      ? await db.select(selectCols).from(requesters).leftJoin(tickets, eq(tickets.requesterId, requesters.id)).where(search).groupBy(requesters.id).orderBy(desc(requesters.createdAt)).limit(500)
      : await db.select(selectCols).from(requesters).innerJoin(tickets, and(eq(tickets.requesterId, requesters.id), inArray(tickets.departmentId, scope))).where(search).groupBy(requesters.id).orderBy(desc(requesters.createdAt)).limit(500);
  return rows.map((r) => ({ ...r, ticketCount: Number(r.ticketCount), createdAt: r.createdAt.toISOString() }));
}

/** Requester ids the viewer may access (have a ticket in their departments). */
function accessibleRequesterIds(scope: string[]) {
  return db.selectDistinct({ id: tickets.requesterId }).from(tickets).where(inArray(tickets.departmentId, scope));
}

/** Lightweight matches for the new-ticket autocomplete, within the viewer's scope. */
export async function searchRequesters(q: string, limit: number, scope: DeptScope): Promise<{ id: string; name: string; email: string; org: string | null }[]> {
  const term = q.trim();
  if (!term) return [];
  if (scope !== 'ALL' && scope.length === 0) return [];
  const search = or(ilike(requesters.name, `%${term}%`), ilike(requesters.email, `%${term}%`));
  const where = scope === 'ALL' ? search : and(search, inArray(requesters.id, accessibleRequesterIds(scope)));
  return db
    .select({ id: requesters.id, name: requesters.name, email: requesters.email, org: requesters.org })
    .from(requesters)
    .where(where)
    .orderBy(desc(requesters.createdAt))
    .limit(limit);
}

/** True if the viewer may act on this requester (System Admin, or a shared ticket). */
export async function requesterAccessible(id: string, scope: DeptScope): Promise<boolean> {
  if (scope === 'ALL') {
    const [r] = await db.select({ id: requesters.id }).from(requesters).where(eq(requesters.id, id)).limit(1);
    return !!r;
  }
  if (scope.length === 0) return false;
  const [t] = await db.select({ id: tickets.id }).from(tickets).where(and(eq(tickets.requesterId, id), inArray(tickets.departmentId, scope))).limit(1);
  return !!t;
}

/** Manually adds a requester. Returns null if the email already exists. */
export async function createRequester(input: {
  name: string;
  email: string;
  org?: string | null;
  notes?: string | null;
}): Promise<{ id: string } | null> {
  const email = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: requesters.id }).from(requesters).where(eq(requesters.email, email)).limit(1);
  if (existing) return null;
  const [row] = await db
    .insert(requesters)
    .values({ name: input.name.trim() || email, email, org: input.org?.trim() || null, notes: input.notes?.trim() || null })
    .returning({ id: requesters.id });
  return { id: row.id };
}

/** Patches a requester's editable fields (name/org/notes); email is immutable here. */
export async function updateRequester(
  id: string,
  patch: { name?: string; org?: string | null; notes?: string | null },
): Promise<boolean> {
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.org !== undefined) set.org = patch.org || null;
  if (patch.notes !== undefined) set.notes = patch.notes || null;
  if (Object.keys(set).length === 0) return true;
  const rows = await db.update(requesters).set(set).where(eq(requesters.id, id)).returning({ id: requesters.id });
  return rows.length > 0;
}

/** Permanently removes a requester. */
export async function deleteRequester(id: string): Promise<boolean> {
  const rows = await db.delete(requesters).where(eq(requesters.id, id)).returning({ id: requesters.id });
  return rows.length > 0;
}
