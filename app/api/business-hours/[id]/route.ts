// Business-hours schedule configuration (single): update and delete by id. Admin only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deleteBusinessHours, updateBusinessHours } from '@/lib/sla';

const window = z.tuple([z.string(), z.string()]);
const scheduleSchema = z
  .object({
    mon: z.array(window), tue: z.array(window), wed: z.array(window), thu: z.array(window),
    fri: z.array(window), sat: z.array(window), sun: z.array(window),
  })
  .partial();

const schema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  schedule: scheduleSchema.optional(),
  holidays: z.array(z.string()).optional(),
});

// PATCH: edit a schedule's windows or holidays (System Admin only).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid schedule.');
  const bh = await updateBusinessHours(params.id, parsed.data);
  if (!bh) return error('Schedule not found.', 404);
  return json({ businessHours: bh });
}

// DELETE: remove a schedule, may fail if still referenced by an SLA plan (System Admin only).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const res = await deleteBusinessHours(params.id);
  if (!res.ok) return error(res.error ?? 'Could not delete.', 400);
  return json({ ok: true });
}
