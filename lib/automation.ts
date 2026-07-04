/** Scheduled ticket maintenance: auto-close and SLA escalation. Server-only.
 * Invoked from the mail poller tick so it runs without extra infrastructure. */

import 'server-only';
import { and, eq, lt, sql, inArray, notInArray, isNotNull } from 'drizzle-orm';
import { db } from './db';
import { departments, tickets, users } from './db/schema';
import { getSystemSettings } from './settings/system';
import { closedStatusKeys, listStatuses } from './statuses';
import { listPriorities } from './priorities';
import { setStatus, setPriority } from './tickets';
import { notify } from './notifications';

const SYSTEM = { id: null, name: 'Automation' };

/** Closes open tickets with no activity for N days (0 = disabled). */
export async function runAutoClose(): Promise<number> {
  const { automation } = await getSystemSettings();
  if (!automation.autoCloseDays || automation.autoCloseDays <= 0) return 0;

  const closed = await closedStatusKeys();
  if (closed.length === 0) return 0;
  const terminal = closed[closed.length - 1]; // most-terminal closed status

  const cutoff = new Date(Date.now() - automation.autoCloseDays * 24 * 60 * 60 * 1000);
  const stale = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(and(notInArray(tickets.status, closed), lt(tickets.updatedAt, cutoff)));

  for (const t of stale) {
    await setStatus(t.id, terminal, SYSTEM, `Auto-closed after ${automation.autoCloseDays} days of inactivity.`);
  }
  return stale.length;
}

/** Escalates overdue tickets once: optionally raise priority and/or notify the team manager. */
export async function runEscalation(): Promise<number> {
  const { escalation } = await getSystemSettings();
  if (!escalation.enabled) return 0;

  const closed = await closedStatusKeys();
  const now = new Date();
  const overdue = await db
    .select({ id: tickets.id, priority: tickets.priority, subject: tickets.subject, departmentId: tickets.departmentId, escalated: tickets.escalatedAt, dueAt: tickets.dueAt })
    .from(tickets)
    .where(and(isNotNull(tickets.dueAt), lt(tickets.dueAt, now), closed.length ? notInArray(tickets.status, closed) : undefined, sql`${tickets.escalatedAt} IS NULL`));

  if (overdue.length === 0) return 0;

  // Priority order (highest first) for one-level bumps.
  const prios = (await listPriorities()).map((p) => p.key); // position order: urgent..low
  const bumpUp = (key: string) => { const i = prios.indexOf(key); return i > 0 ? prios[i - 1] : key; };

  for (const t of overdue) {
    if (escalation.raisePriorityOnBreach) {
      const next = bumpUp(t.priority);
      if (next !== t.priority) await setPriority(t.id, next, SYSTEM);
    }
    if (escalation.notifyManagerOnBreach && t.departmentId) {
      const [d] = await db.select({ managerId: departments.managerId, name: departments.name }).from(departments).where(eq(departments.id, t.departmentId));
      if (d?.managerId) {
        await notify(d.managerId, 'escalation', { ticketId: t.id, title: `SLA breached: ${t.subject} (${t.id})`, body: `${t.id} is past its SLA due date.`, i18n: { titleKey: 'item.escalation.title', bodyKey: 'item.escalation.body', params: { subject: t.subject, ref: t.id } } }, { email: true });
      }
    }
    await db.update(tickets).set({ escalatedAt: now }).where(eq(tickets.id, t.id));
  }
  return overdue.length;
}

let lastRun = 0;
/** Runs maintenance at most once every 5 minutes; safe to call repeatedly. */
const INTERVAL_MS = 5 * 60 * 1000;

/**
 * Atomically claims the maintenance slot so only one instance runs the sweeps
 * per interval, even across multiple processes/instances. The claim is a single
 * conditional upsert on a settings row; it succeeds only if the last run is
 * older than the interval. Connection-pool safe (no session-bound locks).
 */
async function claimMaintenanceSlot(): Promise<boolean> {
  const now = Date.now();
  const cutoff = now - INTERVAL_MS;
  const value = JSON.stringify({ at: now });
  const res = (await db.execute(sql`
    INSERT INTO settings (key, value, updated_at)
    VALUES ('maintenance_lock', ${value}::jsonb, now())
    ON CONFLICT (key) DO UPDATE SET value = ${value}::jsonb, updated_at = now()
    WHERE (settings.value->>'at')::bigint < ${cutoff}
    RETURNING key
  `)) as unknown as { rows: { key: string }[] };
  return res.rows.length > 0;
}

export async function runMaintenance(): Promise<void> {
  if (Date.now() - lastRun < INTERVAL_MS) return; // cheap per-process pre-filter
  lastRun = Date.now();
  // Cross-instance guard: bail if another instance already ran this interval.
  try {
    if (!(await claimMaintenanceSlot())) return;
  } catch (e) {
    console.error('[reqsolve] maintenance claim failed:', (e as Error).message);
    return;
  }
  try { await runAutoClose(); } catch (e) { console.error('[reqsolve] auto-close failed:', (e as Error).message); }
  try { await runEscalation(); } catch (e) { console.error('[reqsolve] escalation failed:', (e as Error).message); }
  try { const { runRetention } = await import('./gdpr'); await runRetention(); } catch (e) { console.error('[reqsolve] retention failed:', (e as Error).message); }
}

/** Starts a background maintenance ticker (independent of email polling). */
const gm = globalThis as unknown as { __reqsolveMaint?: boolean };
export function ensureMaintenance(): void {
  if (gm.__reqsolveMaint) return;
  gm.__reqsolveMaint = true;
  void runMaintenance(); // run once on startup
  const handle = setInterval(() => { void runMaintenance(); }, 5 * 60 * 1000);
  if (typeof handle.unref === 'function') handle.unref();
}
