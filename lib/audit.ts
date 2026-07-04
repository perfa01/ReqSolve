/** Audit trail: the ticket-event timeline plus admin/security events. Server-only. */

import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from './db';
import { auditLog } from './db/schema';
import { type DeptScope } from './access';

export interface AuditEntry {
  id: string;
  ticketId: string;
  ticketSubject: string | null;
  kind: string;
  actorName: string;
  body: string;
  at: string;
}

/** Ticket-timeline event kinds shown in the trail (the per-ticket history). */
export const AUDIT_KINDS = ['created', 'status', 'closed', 'reopen', 'assigned', 'priority', 'transfer', 'due', 'note', 'routed'];

/**
 * Admin / security / GDPR action kinds recorded in `audit_log` (NOT ticket
 * events). These are global, so they appear only in the System-Admin view. Keep
 * in sync with the `action` strings passed to writeAudit() and the `audit.kind.*`
 * i18n labels.
 */
export const ADMIN_AUDIT_KINDS = [
  'gdpr.export', 'gdpr.erase',
  'agent.create', 'agent.update', 'agent.delete',
  'role.create', 'role.update', 'role.delete',
  'department.create', 'department.update', 'department.delete',
  'mailbox.create', 'mailbox.delete',
  'ai.settings',
];

/** What writeAudit records: who did what to which target, with optional before/after. */
export interface AuditAction {
  actorId: string | null;
  action: string;
  target?: string | null;
  before?: unknown;
  after?: unknown;
}

/**
 * Records an admin / security / GDPR mutation in `audit_log`. Best-effort: a
 * failed audit write must never break the operation it is recording, so it only
 * logs on error. Callers pass a human-readable `target` (e.g. the agent's name)
 * since it is shown directly in the audit screen.
 */
export async function writeAudit(a: AuditAction): Promise<void> {
  try {
    await db.insert(auditLog).values({
      actorId: a.actorId ?? null,
      action: a.action,
      target: a.target ?? null,
      before: a.before === undefined ? null : (a.before as object),
      after: a.after === undefined ? null : (a.after as object),
    });
  } catch (e) {
    console.error('[reqsolve] audit write failed:', (e as Error).message);
  }
}

export interface AuditFilters { q?: string; kind?: string; limit?: number; offset?: number }

/**
 * Lists the audit trail, newest first. Combines per-ticket timeline events
 * (department-scoped) with global admin/security events from `audit_log`. The
 * admin events are only included for a System Admin (scope === 'ALL'); a
 * Department Admin sees only their departments' ticket events.
 */
export async function listAudit(f: AuditFilters = {}, scope: DeptScope = 'ALL'): Promise<{ entries: AuditEntry[]; total: number }> {
  const limit = Math.min(f.limit ?? 50, 200);
  const offset = Math.max(f.offset ?? 0, 0);
  const validKinds = [...AUDIT_KINDS, ...ADMIN_AUDIT_KINDS];
  const kind = f.kind && validKinds.includes(f.kind) ? f.kind : null;
  const term = f.q ? `%${f.q}%` : null;
  const includeAdmin = scope === 'ALL';

  // Department isolation for the ticket-event branch: System Admin sees all,
  // a member sees only their departments, a member of nothing sees nothing.
  const deptSql =
    scope === 'ALL'
      ? sql`true`
      : scope.length === 0
        ? sql`false`
        : sql`t.department_id IN (${sql.join(scope.map((d) => sql`${d}`), sql`, `)})`;

  const teKind = kind ? sql`AND te.kind = ${kind}` : sql``;
  const teTerm = term
    ? sql`AND (te.ticket_id ILIKE ${term} OR te.actor_name ILIKE ${term} OR te.body ILIKE ${term})`
    : sql``;

  const ticketBranch = sql`
    SELECT te.id AS id, te.ticket_id AS ticket_id, t.subject AS ticket_subject,
           te.kind AS kind, te.actor_name AS actor_name, te.body AS body, te.created_at AS at
    FROM ticket_events te
    LEFT JOIN tickets t ON te.ticket_id = t.id
    WHERE ${deptSql} ${teKind} ${teTerm}
  `;

  const alKind = kind ? sql`AND al.action = ${kind}` : sql``;
  const alTerm = term
    ? sql`AND (al.action ILIKE ${term} OR coalesce(u.name, '') ILIKE ${term} OR coalesce(al.target, '') ILIKE ${term})`
    : sql``;
  const adminBranch = sql`
    SELECT al.id AS id, '' AS ticket_id, NULL::text AS ticket_subject,
           al.action AS kind, coalesce(u.name, 'System') AS actor_name,
           coalesce(al.target, al.action) AS body, al.created_at AS at
    FROM audit_log al
    LEFT JOIN users u ON al.actor_id = u.id
    WHERE 1=1 ${alKind} ${alTerm}
  `;

  const union = includeAdmin ? sql`(${ticketBranch}) UNION ALL (${adminBranch})` : sql`(${ticketBranch})`;

  const rows = (await db.execute(sql`
    SELECT * FROM (${union}) AS audit
    ORDER BY at DESC
    LIMIT ${limit} OFFSET ${offset}
  `)) as unknown as {
    rows: { id: string; ticket_id: string; ticket_subject: string | null; kind: string; actor_name: string; body: string; at: Date | string }[];
  };

  const countRes = (await db.execute(sql`
    SELECT count(*)::int AS n FROM (${union}) AS audit
  `)) as unknown as { rows: { n: number }[] };

  return {
    entries: rows.rows.map((r) => ({
      id: r.id,
      ticketId: r.ticket_id,
      ticketSubject: r.ticket_subject,
      kind: r.kind,
      actorName: r.actor_name,
      body: r.body,
      at: (r.at instanceof Date ? r.at : new Date(r.at)).toISOString(),
    })),
    total: Number(countRes.rows[0]?.n ?? 0),
  };
}
