// SLA plan configuration (single): update and delete by id. Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deleteSlaPlan, updateSlaPlan } from '@/lib/sla';

const schema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  responseMinutes: z.number().int().min(0).max(1_000_000).nullable().optional(),
  resolutionMinutes: z.number().int().min(0).max(1_000_000).nullable().optional(),
  businessHoursId: z.string().nullable().optional(),
});

// PATCH: edit an SLA plan's targets or schedule (System Admin only).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid plan.');
  const plan = await updateSlaPlan(params.id, parsed.data);
  if (!plan) return error('Plan not found.', 404);
  return json({ plan });
}

// DELETE: remove an SLA plan, may fail if still in use (System Admin only).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const res = await deleteSlaPlan(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  return json({ ok: true });
}
