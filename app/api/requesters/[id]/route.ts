// Single-requester API: edit (department-scoped) and delete (System Admin, since
// it detaches the person from tickets across all departments).
import { error, isResponse, json, requireSystemAdmin, requireUser } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { deleteRequester, requesterAccessible, updateRequester } from '@/lib/requesters';
import { anonymizeRequester } from '@/lib/gdpr';

/** PATCH /api/requesters/:id — edit a requester. Only if the caller shares a ticket-department with them. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: can only edit a requester you share a ticket-department with.
  if (!(await requesterAccessible(params.id, departmentScope(auth)))) return error('Requester not found.', 404);
  const b = await req.json().catch(() => ({}));
  const ok = await updateRequester(params.id, {
    name: typeof b.name === 'string' ? b.name : undefined,
    org: b.org !== undefined ? b.org : undefined,
    notes: b.notes !== undefined ? b.notes : undefined,
  });
  if (!ok) return error('Requester not found.', 404);
  return json({ ok: true });
}

/** DELETE /api/requesters/:id — remove a requester. System Admin only (cross-department directory op). */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  // Deleting a requester detaches them from tickets across ALL departments — a
  // cross-department directory operation, so it is System Admin only.
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  // Scrub the person's PII from their tickets/messages/files FIRST — otherwise
  // deleting the directory row only nulls the link and strands the data with no
  // way to erase it later. Then remove the (now-anonymized) directory row.
  await anonymizeRequester(params.id);
  const ok = await deleteRequester(params.id);
  if (!ok) return error('Requester not found.', 404);
  return json({ ok: true });
}
