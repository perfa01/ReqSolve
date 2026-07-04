// Roles collection API: list roles + permission catalog (any user) and create
// (System Admin). Roles are the granular permission grants assigned to users.
import { z } from 'zod';
import { error, isResponse, json, requireSystemAdmin, requireUser } from '@/lib/api';
import { PERMISSIONS, ALL_KEYS, createRole, listRoles } from '@/lib/roles';
import { writeAudit } from '@/lib/audit';

/** GET /api/roles — list roles and the available permission catalog. Any authenticated user. */
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ roles: await listRoles(), permissions: PERMISSIONS });
}

const schema = z.object({
  name: z.string().trim().min(1).max(40),
  permissions: z.array(z.enum(ALL_KEYS as [string, ...string[]])).default([]),
});

/** POST /api/roles — create a role. System Admin only (roles grant system-wide permissions). */
// Roles grant permissions across the whole system — System Admin only.
export async function POST(req: Request) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid role.');
  const role = await createRole(parsed.data.name, parsed.data.permissions);
  await writeAudit({ actorId: auth.id, action: 'role.create', target: parsed.data.name, after: { permissions: parsed.data.permissions } });
  return json({ role }, 201);
}
