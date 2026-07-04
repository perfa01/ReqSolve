// SLA plan configuration (collection): list and create.
// Plans (response/resolution targets + business-hours link) are global; writes are admin-only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { createSlaPlan, listSlaPlans } from '@/lib/sla';

// GET: list all SLA plans (any authenticated user).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ plans: await listSlaPlans() });
}

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  responseMinutes: z.number().int().min(0).max(1_000_000).nullable().optional(),
  resolutionMinutes: z.number().int().min(0).max(1_000_000).nullable().optional(),
  businessHoursId: z.string().nullable().optional(),
});

// POST: create an SLA plan (System Admin only).
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid plan.');
  return json({ plan: await createSlaPlan(parsed.data) }, 201);
}
