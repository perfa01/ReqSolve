// Single-department API: update/membership (dept admin or System Admin) and
// delete (System Admin). Scoped so admins of other departments can't cross over.
import { error, isResponse, json, requireSystemAdmin, requireUser } from '@/lib/api';
import { canAdminDepartment } from '@/lib/access';
import {
  deleteDepartment,
  departmentNameTaken,
  departmentTicketCount,
  getDepartment,
  setDepartmentMembership,
  updateDepartment,
} from '@/lib/departments';
import { writeAudit } from '@/lib/audit';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * PATCH /api/departments/:id — update settings/mailbox link/membership.
 * Allowed for the department's own admin or a System Admin (see canAdminDepartment).
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const dept = await getDepartment(params.id);
  if (!dept) return error('Department not found.', 404);
  // A department's own admin (or a System Admin) manages its settings, mailbox link,
  // and membership. Plain agents and admins of OTHER departments are denied.
  if (!canAdminDepartment(auth, params.id)) return error('You don’t have permission to manage this department.', 403);

  const body = await req.json().catch(() => ({}));
  const patch: { name?: string; color?: string; email?: string | null; managerId?: string | null; defaultSlaPlanId?: string | null } = {};

  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 60) return error('A valid department name is required.');
    if (await departmentNameTaken(name, params.id)) return error('A department with that name already exists.', 409);
    patch.name = name;
  }
  if (body.color !== undefined) {
    if (!COLOR_RE.test(body.color)) return error('A valid hex color is required.');
    patch.color = body.color;
  }
  if (body.email !== undefined) patch.email = body.email && String(body.email).trim() ? String(body.email).trim() : null;
  if (body.managerId !== undefined) patch.managerId = body.managerId || null;
  if (body.defaultSlaPlanId !== undefined) patch.defaultSlaPlanId = body.defaultSlaPlanId || null;

  let department = await updateDepartment(params.id, patch);
  // Membership (department_members) — memberIds plus the subset who are dept admins.
  if (Array.isArray(body.memberIds)) {
    const memberIds = body.memberIds.filter((x: unknown) => typeof x === 'string') as string[];
    const deptAdminIds = Array.isArray(body.deptAdminIds)
      ? (body.deptAdminIds.filter((x: unknown) => typeof x === 'string') as string[]).filter((id) => memberIds.includes(id))
      : [];
    department = (await setDepartmentMembership(params.id, memberIds, deptAdminIds)) ?? department;
  }
  await writeAudit({ actorId: auth.id, action: 'department.update', target: dept.name, after: { ...patch, membershipChanged: Array.isArray(body.memberIds) || undefined } });
  return json({ department });
}

/** DELETE /api/departments/:id — remove a department. System Admin only; blocked while it still has tickets. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  // Deleting a department is an org-structure change — System Admin only.
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;

  const dept = await getDepartment(params.id);
  if (!dept) return error('Department not found.', 404);

  const inUse = await departmentTicketCount(params.id);
  if (inUse > 0) {
    return error(`This department still has ${inUse} ticket(s). Reassign or close them first.`, 409);
  }
  await deleteDepartment(params.id);
  await writeAudit({ actorId: auth.id, action: 'department.delete', target: dept.name });
  return json({ ok: true });
}
