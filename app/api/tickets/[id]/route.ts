/**
 * Single-ticket endpoint: read one ticket and apply audited, action-based
 * mutations (status, priority, assignee, transfer, tags, watchers, …).
 * Every operation is department-scoped — a ticket outside your departments 404s.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, userCanAccessDepartment } from '@/lib/access';
import { getUserById } from '@/lib/auth';
import { getSystemSettings } from '@/lib/settings/system';
import { getDepartment } from '@/lib/departments';
import {
  addApprovedDocs,
  addTag,
  addWatcher,
  getTicket,
  removeApprovedDoc,
  removeTag,
  removeWatcher,
  setAssignee,
  setCustomFields,
  setDue,
  setHelpTopic,
  setPriority,
  setRequestFields,
  setStatus,
  setTicketType,
  transferDepartment,
  type Actor,
} from '@/lib/tickets';
import { getHelpTopic } from '@/lib/helpTopics';
import { closedStatusKeys, statusKeys } from '@/lib/statuses';
import { priorityKeys } from '@/lib/priorities';

// Fetch a single ticket. Requires a session; department isolation applies.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const ticket = await getTicket(params.id);
  if (!ticket) return error('Ticket not found.', 404);
  // Department isolation: a ticket outside the viewer's departments is denied
  // (404, not just hidden) even on direct-ID access.
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);
  return json({ ticket });
}

// Action-based mutation endpoint — every change is audited as a thread event.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const existing = await getTicket(params.id);
  if (!existing) return error('Ticket not found.', 404);
  // Department isolation: cannot mutate a ticket outside your departments.
  if (!canAccessDepartment(auth, existing.departmentId)) return error('Ticket not found.', 404);

  const actor: Actor = { id: auth.id, name: auth.name };
  const perms = auth.permissions ?? [];
  const can = (p: string) => perms.includes('*') || perms.includes(p);
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  // Per-action permission gate.
  const PERM_FOR: Record<string, string> = {
    status: 'tickets.status',
    priority: 'tickets.priority',
    assignee: 'tickets.assign',
    transfer: 'tickets.transfer',
    // Working a request's content (type, Antrag fields, approved docs) requires
    // the general "reply / work the ticket" permission — not just view access.
    type: 'tickets.reply',
    requestFields: 'tickets.reply',
    addApprovedDocs: 'tickets.reply',
    removeApprovedDoc: 'tickets.reply',
  };
  if (PERM_FOR[action] && !can(PERM_FOR[action])) return error('You don’t have permission to do that.', 403);

  switch (action) {
    case 'status': {
      if (!(await statusKeys()).includes(body.value)) return error('Invalid status.');
      const closed = await closedStatusKeys();
      const settings = await getSystemSettings();
      const reopening = closed.includes(existing.status) && !closed.includes(body.value);
      if (reopening && !settings.behavior.allowReopen) {
        return error('Reopening resolved tickets is disabled in settings.');
      }
      // Require a reason when resolving/closing, if configured.
      const closing = !closed.includes(existing.status) && closed.includes(body.value);
      const reason = typeof body.reason === 'string' ? body.reason : '';
      if (closing && settings.automation.requireResolveReason && !reason.trim()) {
        return error('A reason is required to resolve or close this ticket.', 422);
      }
      await setStatus(params.id, body.value, actor, reason);
      break;
    }
    case 'priority': {
      if (!(await priorityKeys()).includes(body.value)) return error('Invalid priority.');
      await setPriority(params.id, body.value, actor);
      break;
    }
    case 'assignee': {
      const assigneeId: string | null = body.value || null;
      let name: string | null = null;
      if (assigneeId) {
        const u = await getUserById(assigneeId);
        if (!u) return error('Unknown assignee.');
        name = u.name;
      }
      await setAssignee(params.id, assigneeId, name, actor);
      break;
    }
    case 'transfer': {
      const dept = await getDepartment(body.value);
      if (!dept) return error('Unknown department.');
      await transferDepartment(params.id, dept.id, dept.name, actor);
      break;
    }
    case 'due': {
      const dueAt = body.value ? new Date(body.value).toISOString() : null;
      await setDue(params.id, dueAt, actor);
      break;
    }
    case 'customFields': {
      if (!body.value || typeof body.value !== 'object') return error('No values provided.');
      await setCustomFields(params.id, body.value as Record<string, unknown>, actor);
      break;
    }
    case 'type': {
      if (body.value !== 'ticket' && body.value !== 'antrag') return error('Invalid type.');
      await setTicketType(params.id, body.value, actor);
      break;
    }
    case 'helpTopic': {
      const topicId: string | null = body.value || null;
      if (topicId && !(await getHelpTopic(topicId))) return error('Unknown help topic.');
      await setHelpTopic(params.id, topicId, actor);
      break;
    }
    case 'requestFields': {
      if (!body.value || typeof body.value !== 'object') return error('No values provided.');
      const v = body.value as Record<string, unknown>;
      await setRequestFields(params.id, { forWhom: v.forWhom as string | null | undefined, what: v.what as string | null | undefined }, actor);
      break;
    }
    case 'addApprovedDocs': {
      const ids = Array.isArray(body.value) ? (body.value as unknown[]).filter((x): x is string => typeof x === 'string') : [];
      if (!ids.length) return error('No documents provided.');
      await addApprovedDocs(params.id, ids, actor);
      break;
    }
    case 'removeApprovedDoc': {
      if (typeof body.value !== 'string') return error('A document id is required.');
      await removeApprovedDoc(params.id, body.value, actor);
      break;
    }
    case 'addTag': {
      const tag = typeof body.value === 'string' ? body.value.trim().slice(0, 40) : '';
      if (!tag) return error('A tag is required.');
      await addTag(params.id, tag, actor);
      break;
    }
    case 'removeTag': {
      if (typeof body.value !== 'string') return error('A tag is required.');
      await removeTag(params.id, body.value, actor);
      break;
    }
    case 'addWatcher': {
      const u = await getUserById(body.value);
      if (!u) return error('Unknown user.');
      // Only add collaborators who can actually access the ticket's department —
      // watching CCs replies/updates, so it must respect the same boundary.
      if (!(await userCanAccessDepartment(u.id, existing.departmentId))) {
        return error('That user can’t access this ticket’s team.', 403);
      }
      await addWatcher(params.id, u.id, u.name, actor);
      break;
    }
    case 'removeWatcher': {
      const u = await getUserById(body.value);
      if (!u) return error('Unknown user.');
      await removeWatcher(params.id, u.id, u.name, actor);
      break;
    }
    default:
      return error('Unknown action.');
  }

  return json({ ticket: await getTicket(params.id) });
}
