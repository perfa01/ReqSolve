// Ticket priority configuration (single): update and delete by id. Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deletePriority, updatePriority } from '@/lib/priorities';

const schema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isDefault: z.boolean().optional(),
  position: z.number().int().min(0).max(999).optional(),
});

// PATCH: edit a priority (System Admin only).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid priority.');
  const priority = await updatePriority(params.id, parsed.data);
  if (!priority) return error('Priority not found.', 404);
  return json({ priority });
}

// DELETE: remove a priority, may fail if still in use (System Admin only).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const res = await deletePriority(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  return json({ ok: true });
}
