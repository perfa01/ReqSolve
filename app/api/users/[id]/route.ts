// Single-user API: update (name/role/active/password) and delete. Admin only,
// with a guard that prevents locking out the last active admin.
import { error, isResponse, json, requireAdmin, validateName, validatePassword } from '@/lib/api';
import { deleteUser, getUserById, otherActiveAdmins, updateUser, type Role } from '@/lib/auth';
import { getRole, legacyRoleFor, actorCanGrantRole } from '@/lib/roles';
import { writeAudit } from '@/lib/audit';

/** PATCH /api/users/:id — update a user. Admin only; blocks demoting/deactivating the last active admin. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const target = await getUserById(params.id);
  if (!target) return error('User not found.', 404);

  const body = await req.json().catch(() => ({}));
  const patch: { name?: string; role?: Role; roleId?: string | null; active?: boolean; password?: string } = {};

  if (body.name !== undefined) {
    const name = validateName(body.name);
    if (!name) return error('A valid name is required.');
    patch.name = name;
  }
  if (body.roleId !== undefined) {
    // A granular role drives both roleId and the derived legacy enum.
    const rid: string | null = body.roleId || null;
    if (rid) {
      const targetRole = await getRole(rid);
      if (!targetRole) return error('Unknown role.');
      // Can't promote someone to a role broader than your own (escalation guard).
      if (!actorCanGrantRole(auth.permissions ?? [], targetRole)) return error('You can’t assign a role with more permissions than your own.', 403);
    }
    patch.roleId = rid;
    patch.role = rid ? await legacyRoleFor(rid) : 'agent';
  } else if (body.role !== undefined) {
    patch.role = body.role === 'admin' ? 'admin' : 'agent';
  }
  if (body.active !== undefined) patch.active = !!body.active;
  if (body.password !== undefined) {
    const pw = validatePassword(body.password);
    if (!pw) return error('Password must be at least 8 characters.');
    patch.password = pw;
  }

  // Don't let the last active admin demote or deactivate themselves into lockout.
  const losingAdmin = (patch.role === 'agent' || patch.active === false) && target.role === 'admin' && target.active;
  if (losingAdmin && (await otherActiveAdmins(target.id)) === 0) {
    return error('You can’t remove the last active admin.', 409);
  }

  const user = await updateUser(params.id, patch);
  // Record what changed, but never the password value itself (just whether it
  // was reset), so secrets stay out of the audit trail.
  await writeAudit({
    actorId: auth.id,
    action: 'agent.update',
    target: target.name,
    after: {
      name: patch.name,
      role: patch.role,
      roleId: patch.roleId,
      active: patch.active,
      passwordReset: patch.password !== undefined ? true : undefined,
    },
  });
  return json({ user });
}

/** DELETE /api/users/:id — delete a user. Admin only; blocks deleting the last active admin. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const target = await getUserById(params.id);
  if (!target) return error('User not found.', 404);

  if (target.role === 'admin' && target.active && (await otherActiveAdmins(target.id)) === 0) {
    return error('You can’t delete the last active admin.', 409);
  }

  await deleteUser(params.id);
  await writeAudit({ actorId: auth.id, action: 'agent.delete', target: target.name });
  return json({ ok: true });
}
