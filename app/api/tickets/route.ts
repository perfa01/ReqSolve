/**
 * Ticket collection endpoint: list the inbox (department-scoped) and create new
 * tickets. First inbox load also kicks off background mail polling + maintenance.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, scopeIds } from '@/lib/access';
import { getDepartment } from '@/lib/departments';
import { getHelpTopic } from '@/lib/helpTopics';
import { getSystemSettings } from '@/lib/settings/system';
import { sendNewTicketAutoresponse } from '@/lib/email/templates';
import { applyAutomation } from '@/lib/rules';
import { createTicket, getTicket, listTickets, type TicketFilters } from '@/lib/tickets';
import { ensurePoller } from '@/lib/email/poller';
import { ensureMaintenance } from '@/lib/automation';
import { statusKeys } from '@/lib/statuses';
import { priorityKeys } from '@/lib/priorities';
import { enabledChannelKeys } from '@/lib/channels';

// List tickets visible to the signed-in agent, filtered by query params and
// always restricted to their accessible departments. Requires a session.
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  ensurePoller(); // start background mail polling on first inbox load (if enabled)
  ensureMaintenance(); // start auto-close / escalation sweeps

  const { searchParams } = new URL(req.url);
  const filters: TicketFilters = {};
  // Department isolation: restrict the list to the viewer's accessible
  // departments server-side (System Admin → undefined = no restriction).
  filters.departmentIds = scopeIds(auth);
  if (searchParams.get('open') === '1') filters.open = true;
  const status = searchParams.get('status');
  if (status && (await statusKeys()).includes(status)) filters.status = status;
  if (searchParams.get('assignee')) filters.assigneeId = searchParams.get('assignee')!;
  if (searchParams.get('unassigned') === '1') filters.unassigned = true;
  if (searchParams.get('department')) filters.departmentId = searchParams.get('department')!;
  if (searchParams.get('q')) filters.q = searchParams.get('q')!;

  return json({ tickets: await listTickets(filters) });
}

// Create a ticket from agent input. Any session may create; the department is
// validated against the agent's access (defaults to their primary), then
// automation + auto-acknowledge run before returning the stored ticket.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const requesterName = typeof body.requesterName === 'string' ? body.requesterName.trim() : '';
  const requesterEmail = typeof body.requesterEmail === 'string' ? body.requesterEmail.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const channelKeys = await enabledChannelKeys();
  const channel: string = channelKeys.includes(body.channel) ? body.channel : channelKeys[0] ?? 'Web form';
  const priority = typeof body.priority === 'string' && (await priorityKeys()).includes(body.priority) ? body.priority : undefined;
  const dueAt = typeof body.dueAt === 'string' && body.dueAt ? new Date(body.dueAt).toISOString() : null;
  const attachmentIds = Array.isArray(body.attachmentIds) ? body.attachmentIds.filter((x: unknown) => typeof x === 'string') : [];

  if (!subject) return error('A subject is required.');
  if (!requesterName) return error('A requester name is required.');
  if (!message) return error('A message is required.');

  let departmentId: string | null = null;
  if (body.departmentId) {
    if (!(await getDepartment(body.departmentId))) return error('Unknown department.');
    // Isolation: an agent may only create tickets in a department they belong to.
    if (!canAccessDepartment(auth, body.departmentId)) return error('You do not have access to that department.', 403);
    departmentId = body.departmentId;
  } else if (!auth.isSystemAdmin) {
    // No department chosen: default a non-system-admin's ticket to their primary
    // department so it always lands inside an accessible space (never unscoped).
    departmentId = auth.departmentIds?.[0] ?? null;
  }

  let helpTopicId: string | null = null;
  if (body.helpTopicId) {
    if (!(await getHelpTopic(body.helpTopicId))) return error('Unknown help topic.');
    helpTopicId = body.helpTopicId;
  }

  const customFields = body.customFields && typeof body.customFields === 'object' ? (body.customFields as Record<string, unknown>) : undefined;

  // Ticket vs Antrag: explicit choice wins; 'auto' (or omitted) lets AI detect it.
  const type = body.type === 'ticket' || body.type === 'antrag' ? body.type : undefined;
  const requestFields =
    body.requestFields && typeof body.requestFields === 'object'
      ? { forWhom: (body.requestFields as Record<string, unknown>).forWhom as string | null | undefined, what: (body.requestFields as Record<string, unknown>).what as string | null | undefined }
      : undefined;
  const approvedDocIds = Array.isArray(body.approvedDocIds) ? body.approvedDocIds.filter((x: unknown) => typeof x === 'string') : [];

  const actor = { id: auth.id, name: auth.name };
  const ticket = await createTicket(
    { subject, requesterName, requesterEmail, departmentId, helpTopicId, customFields, channel, priority, dueAt, message, attachmentIds, type, requestFields, approvedDocIds },
    actor,
  );
  // Run routing rules + AI priority detection on the new ticket (never fatal).
  await applyAutomation(ticket.id);
  // Auto-acknowledge on non-email channels too, when enabled (email tickets are
  // already acknowledged at ingest). Gated by the autoresponder template.
  if ((await getSystemSettings()).automation.autoAck) await sendNewTicketAutoresponse(ticket.id);
  const finalTicket = (await getTicket(ticket.id)) ?? ticket;
  return json({ ticket: finalTicket }, 201);
}
