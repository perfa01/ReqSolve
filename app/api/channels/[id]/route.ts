// Intake channel configuration (single): update and delete by id. Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deleteChannel, updateChannel } from '@/lib/channels';

const schema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  enabled: z.boolean().optional(),
  position: z.number().int().min(0).max(999).optional(),
});

// PATCH: edit a channel, e.g. rename or enable/disable (System Admin only).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid channel.');
  const channel = await updateChannel(params.id, parsed.data);
  if (!channel) return error('Channel not found.', 404);
  return json({ channel });
}

// DELETE: remove a channel, may fail if still in use (System Admin only).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const res = await deleteChannel(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  return json({ ok: true });
}
