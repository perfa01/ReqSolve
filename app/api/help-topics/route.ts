// Help topic configuration (collection): list and create.
// Topics are department-scoped, so reads/writes are filtered by the viewer's access.
import { z } from 'zod';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig, departmentScope } from '@/lib/access';
import { createHelpTopic, listActiveHelpTopics, listHelpTopics } from '@/lib/helpTopics';

// GET: list topics visible to the signed-in user (any authenticated user).
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // ?active=1 returns only enabled topics (for the request form).
  // Department isolation: global topics plus the viewer's departments'.
  const active = new URL(req.url).searchParams.get('active') === '1';
  const scope = departmentScope(auth);
  return json({ topics: active ? await listActiveHelpTopics(scope) : await listHelpTopics(scope) });
}

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  departmentId: z.string().nullable().optional(),
  defaultPriority: z.string().optional(),
});

// POST: create a help topic. Requires config-manage rights for the target scope
// (System Admin for global, department admin for a department-scoped topic).
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid topic.');
  // Global topic → System Admin; a department topic → that department's admin.
  if (!canManageConfig(auth, parsed.data.departmentId ?? null)) return error('You don’t have permission to manage this configuration.', 403);
  return json({ topic: await createHelpTopic(parsed.data) }, 201);
}
