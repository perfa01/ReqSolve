// Departments collection API: list (any user) and create (System Admin).
// Departments are the org-structure unit ReqSolve scopes tickets and access by.
import { error, isResponse, json, requireSystemAdmin, requireUser } from '@/lib/api';
import {
  createDepartment,
  departmentNameTaken,
  listDepartments,
} from '@/lib/departments';
import { writeAudit } from '@/lib/audit';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** GET /api/departments — list all departments. Any authenticated user (needed across the UI). */
// Any authenticated user can read departments (needed across the UI).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ departments: await listDepartments() });
}

/** POST /api/departments — create a department. System Admin only (org-structure change). */
// Creating a department is an org-structure change — System Admin only.
export async function POST(req: Request) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const color = typeof body.color === 'string' ? body.color : '';
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : null;
  const managerId = typeof body.managerId === 'string' && body.managerId ? body.managerId : null;

  if (!name || name.length > 60) return error('A department name is required.');
  if (!COLOR_RE.test(color)) return error('A valid hex color is required.');
  if (await departmentNameTaken(name)) return error('A department with that name already exists.', 409);

  const department = await createDepartment({ name, color, email, managerId });
  await writeAudit({ actorId: auth.id, action: 'department.create', target: name });
  return json({ department }, 201);
}
