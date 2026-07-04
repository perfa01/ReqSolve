// Ticket custom-field configuration (single): update and delete by id. Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { FIELD_TYPES, deleteCustomField, updateCustomField } from '@/lib/customFields';

const schema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  type: z.enum(FIELD_TYPES as [string, ...string[]]).optional(),
  options: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  required: z.boolean().optional(),
  showOnForm: z.boolean().optional(),
  isActive: z.boolean().optional(),
  position: z.number().int().min(0).max(999).optional(),
});

// PATCH: edit a custom field, e.g. label, options, or active state (System Admin only).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid field.');
  const field = await updateCustomField(params.id, parsed.data as never);
  if (!field) return error('Field not found.', 404);
  return json({ field });
}

// DELETE: remove a custom field (System Admin only).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  await deleteCustomField(params.id);
  return json({ ok: true });
}
