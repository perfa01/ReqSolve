/**
 * Merge this ticket (the source) into a target ticket. The agent must have access
 * to BOTH tickets' departments. The source's conversation, attachments and
 * watchers move to the target; the source is closed with a pointer note.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { getTicket, mergeTickets } from '@/lib/tickets';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  // Merging closes the source and moves its conversation — gate it like a transfer.
  const perms = auth.permissions ?? [];
  if (!(perms.includes('*') || perms.includes('tickets.transfer'))) return error('You don’t have permission to merge tickets.', 403);

  const body = await req.json().catch(() => ({}));
  const targetId = typeof body.targetId === 'string' ? body.targetId : '';
  if (!targetId) return error('A target ticket is required.');

  const source = await getTicket(params.id);
  if (!source || !canAccessDepartment(auth, source.departmentId)) return error('Ticket not found.', 404);
  const target = await getTicket(targetId);
  if (!target || !canAccessDepartment(auth, target.departmentId)) return error('Target ticket not found.', 404);

  const res = await mergeTickets(params.id, targetId, { id: auth.id, name: auth.name });
  if (!res.ok) return error(res.error ?? 'Could not merge.', 400);
  return json({ ok: true });
}
