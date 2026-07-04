// Help topic configuration (single): update and delete by id.
// Permission is checked against the existing topic's department scope.
import { z } from 'zod';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig } from '@/lib/access';
import { deleteHelpTopic, getHelpTopic, updateHelpTopic } from '@/lib/helpTopics';

const schema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  departmentId: z.string().nullable().optional(),
  defaultPriority: z.string().optional(),
  isActive: z.boolean().optional(),
  position: z.number().int().min(0).max(999).optional(),
});

// PATCH: edit a topic; needs config-manage rights for both the current and any new department.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getHelpTopic(params.id);
  if (!existing) return error('Topic not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this topic.', 403);
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid topic.');
  // Moving a topic to another department requires admin rights there too.
  if (parsed.data.departmentId !== undefined && !canManageConfig(auth, parsed.data.departmentId)) {
    return error('You don’t have permission to move this topic to that department.', 403);
  }
  const topic = await updateHelpTopic(params.id, parsed.data);
  if (!topic) return error('Topic not found.', 404);
  return json({ topic });
}

// DELETE: remove a topic. Requires config-manage rights for its department scope.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getHelpTopic(params.id);
  if (!existing) return error('Topic not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this topic.', 403);
  await deleteHelpTopic(params.id);
  return json({ ok: true });
}
