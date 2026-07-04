// Ticket status configuration (single): update and delete by id.
// Permission is checked against the existing status's department scope.
import { z } from 'zod';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig } from '@/lib/access';
import { deleteStatus, getStatus, updateStatus } from '@/lib/statuses';

const schema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isOpenState: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  position: z.number().int().min(0).max(999).optional(),
});

// PATCH: edit a status. Requires config-manage rights for its department scope.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getStatus(params.id);
  if (!existing) return error('Status not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this status.', 403);
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid status.');
  const status = await updateStatus(params.id, parsed.data);
  if (!status) return error('Status not found.', 404);
  return json({ status });
}

// DELETE: remove a status (may fail if still in use). Same scope check as PATCH.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getStatus(params.id);
  if (!existing) return error('Status not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this status.', 403);
  const res = await deleteStatus(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  return json({ ok: true });
}
