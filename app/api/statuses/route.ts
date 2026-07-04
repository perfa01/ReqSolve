// Ticket status configuration (collection): list and create.
// Statuses are department-scoped, so reads/writes are filtered by the viewer's access.
import { z } from 'zod';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig, departmentScope } from '@/lib/access';
import { createStatus, listStatuses } from '@/lib/statuses';

// GET: list statuses visible to the signed-in user (any authenticated user).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: global statuses plus the viewer's departments' (config-scope).
  return json({ statuses: await listStatuses(departmentScope(auth)) });
}

const schema = z.object({
  label: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isOpenState: z.boolean(),
  isDefault: z.boolean().optional(),
  departmentId: z.string().nullable().optional(),
});

// POST: create a status. Requires config-manage rights for the target scope
// (System Admin for global, department admin for a department-scoped status).
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid status.');
  // Global config → System Admin; a department status → that department's admin.
  if (!canManageConfig(auth, parsed.data.departmentId ?? null)) return error('You don’t have permission to manage this configuration.', 403);
  return json({ status: await createStatus(parsed.data) }, 201);
}
