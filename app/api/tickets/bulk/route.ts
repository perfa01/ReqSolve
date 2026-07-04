/**
 * Bulk actions on multiple tickets from the inbox (assign / status / priority /
 * transfer). Every ticket is independently checked for department access AND the
 * acting agent's per-action permission — a ticket the agent can't touch is
 * skipped, never applied. Returns how many were applied vs skipped.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { getUserById } from '@/lib/auth';
import { getDepartment } from '@/lib/departments';
import { getTicket, mergeTickets, setAssignee, setPriority, setStatus, transferDepartment, type Actor } from '@/lib/tickets';
import { statusKeys, closedStatusKeys } from '@/lib/statuses';
import { priorityKeys } from '@/lib/priorities';
import { getSystemSettings } from '@/lib/settings/system';

const PERM_FOR: Record<string, string> = {
  status: 'tickets.status',
  priority: 'tickets.priority',
  assignee: 'tickets.assign',
  transfer: 'tickets.transfer',
  merge: 'tickets.transfer',
};

export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? (body.ids as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 200) : [];
  const action = typeof body.action === 'string' ? body.action : '';
  if (!ids.length) return error('No tickets selected.');
  if (!PERM_FOR[action]) return error('Unsupported bulk action.');

  const perms = auth.permissions ?? [];
  if (!(perms.includes('*') || perms.includes(PERM_FOR[action]))) {
    return error('You don’t have permission to do that.', 403);
  }

  // Validate the value once (shared across all tickets).
  let assigneeName: string | null = null;
  if (action === 'status' && !(await statusKeys()).includes(body.value)) return error('Invalid status.');
  // Status policy — mirror the single-ticket endpoint so bulk can't bypass the
  // reopen/resolve-reason guards. A shared reason applies to the whole batch;
  // tickets that would violate policy are skipped, not force-changed. (audit B3)
  let closedSet: Set<string> | null = null;
  let statusPolicy: { allowReopen: boolean; requireReason: boolean } | null = null;
  const bulkReason = typeof body.reason === 'string' ? body.reason : '';
  if (action === 'status') {
    const closed = await closedStatusKeys();
    closedSet = new Set(closed);
    const s = await getSystemSettings();
    statusPolicy = { allowReopen: s.behavior.allowReopen, requireReason: s.automation.requireResolveReason };
  }
  if (action === 'priority' && !(await priorityKeys()).includes(body.value)) return error('Invalid priority.');
  if (action === 'assignee' && body.value) {
    const u = await getUserById(body.value);
    if (!u) return error('Unknown assignee.');
    assigneeName = u.name;
  }
  let dept: { id: string; name: string } | null = null;
  if (action === 'transfer') {
    const d = await getDepartment(body.value);
    if (!d) return error('Unknown department.');
    dept = { id: d.id, name: d.name };
  }
  // Merge: value is the survivor (target). It must be a ticket the agent can access;
  // every other selected ticket is merged into it.
  if (action === 'merge') {
    const target = await getTicket(body.value);
    if (!target || !canAccessDepartment(auth, target.departmentId)) return error('Unknown target ticket.');
  }

  const actor: Actor = { id: auth.id, name: auth.name };
  let applied = 0;
  let skipped = 0;
  for (const id of ids) {
    const ticket = await getTicket(id);
    // Department isolation: silently skip tickets outside the agent's departments.
    if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) {
      skipped++;
      continue;
    }
    if (action === 'merge') {
      // The survivor itself isn't merged (and isn't a "skip" either); everything
      // else folds into it.
      if (id === body.value) continue;
      const res = await mergeTickets(id, body.value, actor);
      if (!res.ok) { skipped++; continue; }
      applied++;
      continue;
    }
    if (action === 'status') {
      // Enforce the same reopen / resolve-reason policy as the single endpoint.
      const reopening = closedSet!.has(ticket.status) && !closedSet!.has(body.value);
      const closing = !closedSet!.has(ticket.status) && closedSet!.has(body.value);
      if (reopening && !statusPolicy!.allowReopen) { skipped++; continue; }
      if (closing && statusPolicy!.requireReason && !bulkReason.trim()) { skipped++; continue; }
      await setStatus(id, body.value, actor, bulkReason || undefined);
    }
    else if (action === 'priority') await setPriority(id, body.value, actor);
    else if (action === 'assignee') await setAssignee(id, body.value || null, assigneeName, actor);
    else if (action === 'transfer' && dept) await transferDepartment(id, dept.id, dept.name, actor);
    applied++;
  }
  return json({ ok: true, applied, skipped });
}
