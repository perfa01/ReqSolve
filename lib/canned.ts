/** Canned responses: reusable reply/note snippets with variables. Server-only. */

import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from './db';
import { cannedResponses, tickets, users } from './db/schema';
import { configScopeFilter, type DeptScope } from './access';
import { cannedInScope } from './dept-isolation';

export interface CannedResponse {
  id: string;
  title: string;
  body: string;
  departmentId: string | null;
  createdAt: string;
}

function toClient(r: typeof cannedResponses.$inferSelect): CannedResponse {
  return { id: r.id, title: r.title, body: r.body, departmentId: r.departmentId, createdAt: r.createdAt.toISOString() };
}

/** Lists canned responses available to the viewer: global (shared) + their
 *  departments' (System Admin sees all). Department-isolated. */
export async function listCanned(scope: DeptScope): Promise<CannedResponse[]> {
  const where = configScopeFilter(scope, cannedResponses.departmentId);
  const rows = await db.select().from(cannedResponses).where(where).orderBy(asc(cannedResponses.title));
  return rows.map(toClient);
}

export async function createCanned(input: { title: string; body: string; departmentId?: string | null }): Promise<CannedResponse> {
  const [row] = await db
    .insert(cannedResponses)
    .values({ title: input.title.trim(), body: input.body, departmentId: input.departmentId ?? null })
    .returning();
  return toClient(row);
}

export async function updateCanned(
  id: string,
  patch: { title?: string; body?: string; departmentId?: string | null },
): Promise<CannedResponse | null> {
  const set: Record<string, unknown> = {};
  if (patch.title !== undefined) set.title = patch.title.trim();
  if (patch.body !== undefined) set.body = patch.body;
  if (patch.departmentId !== undefined) set.departmentId = patch.departmentId || null;
  if (Object.keys(set).length === 0) return getCanned(id);
  const [row] = await db.update(cannedResponses).set(set).where(eq(cannedResponses.id, id)).returning();
  return row ? toClient(row) : null;
}

/** Loads a canned response by id. When `scope` is given, returns null unless the
 *  response is within the caller's departments (global/shared responses stay
 *  visible) — so a render call can't reach another department's snippet. */
export async function getCanned(id: string, scope?: DeptScope): Promise<CannedResponse | null> {
  const [row] = await db.select().from(cannedResponses).where(eq(cannedResponses.id, id));
  if (!row) return null;
  if (scope !== undefined && !cannedInScope(row.departmentId, scope)) return null;
  return toClient(row);
}

export async function deleteCanned(id: string): Promise<boolean> {
  const rows = await db.delete(cannedResponses).where(eq(cannedResponses.id, id)).returning({ id: cannedResponses.id });
  return rows.length > 0;
}

/** Supported placeholders, resolved against the current ticket + agent. */
export function cannedVariables(): string[] {
  return ['{{requester.name}}', '{{requester.email}}', '{{ticket.id}}', '{{ticket.subject}}', '{{agent.name}}', '{{agent.signature}}'];
}

/** Resolves a canned body's variables for a ticket and the acting agent. Pass
 *  `scope` so a foreign-department canned response resolves to null (404). The
 *  caller MUST separately enforce that the agent may access `ticketId`'s
 *  department before calling — this interpolates the ticket's requester PII. */
export async function renderCanned(id: string, ticketId: string, agent: { id: string; name: string }, scope?: DeptScope): Promise<string | null> {
  const canned = await getCanned(id, scope);
  if (!canned) return null;
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
  const [agentRow] = await db.select({ signature: users.signature }).from(users).where(eq(users.id, agent.id));
  const map: Record<string, string> = {
    'requester.name': ticket?.requesterName ?? '',
    'requester.email': ticket?.requesterEmail ?? '',
    'ticket.id': ticket?.id ?? '',
    'ticket.subject': ticket?.subject ?? '',
    'agent.name': agent.name,
    'agent.signature': agentRow?.signature ?? '',
  };
  return canned.body.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => map[key] ?? `{{${key}}}`);
}
