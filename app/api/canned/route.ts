/**
 * Canned-response collection: list (any agent, scoped) and create. Creating a
 * global response needs System Admin; a department's needs that department's admin.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig, departmentScope } from '@/lib/access';
import { createCanned, listCanned } from '@/lib/canned';

// List canned responses available to the agent (global + their departments').
// Session required.
export async function GET(_req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: scope is derived server-side from the session (never from a
  // client-supplied ?department) — global responses plus the viewer's departments'.
  return json({ canned: await listCanned(departmentScope(auth)) });
}

// Create a canned response. Config-manage rights are checked against the target
// department (global = System Admin only).
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const b = await req.json().catch(() => ({}));
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const body = typeof b.body === 'string' ? b.body : '';
  const departmentId = typeof b.departmentId === 'string' && b.departmentId ? b.departmentId : null;
  if (!title) return error('A title is required.');
  if (!body.trim()) return error('A body is required.');
  // Global canned response → System Admin; a department's → that department's admin.
  if (!canManageConfig(auth, departmentId)) return error('You don’t have permission to manage this configuration.', 403);
  return json({ canned: await createCanned({ title, body, departmentId }) }, 201);
}
