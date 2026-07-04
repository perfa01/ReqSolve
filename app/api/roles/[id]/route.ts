// Single-role API: rename / re-permission (PATCH) and delete. System Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireSystemAdmin } from '@/lib/api';
import { ALL_KEYS, deleteRole, updateRole } from '@/lib/roles';
import { writeAudit } from '@/lib/audit';

const schema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  permissions: z.array(z.enum(ALL_KEYS as [string, ...string[]])).optional(),
});

/** PATCH /api/roles/:id — update a role's name and/or permissions. System Admin only. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid role.');
  const role = await updateRole(params.id, parsed.data);
  if (!role) return error('Role not found.', 404);
  await writeAudit({ actorId: auth.id, action: 'role.update', target: role.name, after: parsed.data });
  return json({ role });
}

/** DELETE /api/roles/:id — delete a role. System Admin only; rejected if still in use. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  const res = await deleteRole(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  await writeAudit({ actorId: auth.id, action: 'role.delete', target: params.id });
  return json({ ok: true });
}
