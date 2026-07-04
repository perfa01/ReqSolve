/**
 * Single canned response: edit and delete. Both require config-manage rights on
 * the response's department; moving it elsewhere also needs rights there.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig } from '@/lib/access';
import { deleteCanned, getCanned, updateCanned } from '@/lib/canned';

// Update a canned response's title/body/department. Requires config-manage on
// the current (and any new) department.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getCanned(params.id);
  if (!existing) return error('Canned response not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this canned response.', 403);
  const b = await req.json().catch(() => ({}));
  const nextDept = b.departmentId !== undefined ? (b.departmentId || null) : undefined;
  // Moving a response to another department requires admin rights there too.
  if (nextDept !== undefined && !canManageConfig(auth, nextDept)) {
    return error('You don’t have permission to move this response to that department.', 403);
  }
  const canned = await updateCanned(params.id, {
    title: typeof b.title === 'string' ? b.title : undefined,
    body: typeof b.body === 'string' ? b.body : undefined,
    departmentId: nextDept,
  });
  if (!canned) return error('Canned response not found.', 404);
  return json({ canned });
}

// Delete a canned response. Requires config-manage on its department.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getCanned(params.id);
  if (!existing) return error('Canned response not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this canned response.', 403);
  const ok = await deleteCanned(params.id);
  if (!ok) return error('Canned response not found.', 404);
  return json({ ok: true });
}
