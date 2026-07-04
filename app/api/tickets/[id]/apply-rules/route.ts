/**
 * Manual re-run of automation (routing rules + AI priority) on one ticket.
 * Session required; department-scoped.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { allowedRuleActions } from '@/lib/dept-isolation';
import { applyAutomation } from '@/lib/rules';
import { getTicket } from '@/lib/tickets';

// Re-run routing rules + AI priority detection on an existing ticket.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const existing = await getTicket(params.id);
  if (!existing) return error('Ticket not found.', 404);
  if (!canAccessDepartment(auth, existing.departmentId)) return error('Ticket not found.', 404);

  // A manual re-run may only perform actions the agent could perform by hand:
  // gate assign / transfer / priority by the agent's own permissions, so the
  // rules engine can't be used to escalate. (M11)
  const perms = auth.permissions ?? [];
  const can = (p: string) => perms.includes('*') || perms.includes(p);
  const allowedActions = allowedRuleActions(can);

  await applyAutomation(params.id, { allowedActions });
  return json({ ticket: await getTicket(params.id) });
}
