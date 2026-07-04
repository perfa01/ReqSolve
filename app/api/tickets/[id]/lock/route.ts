/**
 * Soft edit-lock for a ticket so two agents don't clobber each other's work.
 * Both handlers require a session and enforce department isolation.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { acquireLock, getTicket, releaseLock } from '@/lib/tickets';

// Acquire (or refresh) an edit lock for collision avoidance.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: no lock on tickets outside your departments.
  const ticket = await getTicket(params.id);
  if (!ticket) return error('Ticket not found.', 404);
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);
  const result = await acquireLock(params.id, { id: auth.id, name: auth.name });
  if (!result) return error('Ticket not found.', 404);
  if (!result.ok) return json({ ok: false, lockedByName: result.lockedByName }, 409);
  return json({ ok: true });
}

// Release the lock (only clears it if held by the caller).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  await releaseLock(params.id, auth.id);
  return json({ ok: true });
}
