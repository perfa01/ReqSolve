// Admin audit log: read-only trail of config/security events, filterable by query and kind.
import { isResponse, json, requireAdmin } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { ADMIN_AUDIT_KINDS, AUDIT_KINDS, listAudit } from '@/lib/audit';

// Lists audit entries (admin only); scoped to the admin's departments.
export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const sp = new URL(req.url).searchParams;
  const scope = departmentScope(auth);
  // Department isolation: a Department Admin sees only their departments' audit trail.
  const res = await listAudit(
    {
      q: sp.get('q') || undefined,
      kind: sp.get('kind') || undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
      offset: sp.get('offset') ? Number(sp.get('offset')) : undefined,
    },
    scope,
  );
  // Global admin/security event kinds are only relevant (and visible) to System Admins.
  const kinds = scope === 'ALL' ? [...AUDIT_KINDS, ...ADMIN_AUDIT_KINDS] : AUDIT_KINDS;
  return json({ ...res, kinds });
}
