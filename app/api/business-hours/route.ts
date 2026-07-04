// Business-hours schedule configuration (collection): list and create.
// Schedules (weekly windows + holidays) back SLA timers; they are global, writes admin-only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { createBusinessHours, listBusinessHours } from '@/lib/sla';

// GET: list all business-hours schedules (any authenticated user).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ businessHours: await listBusinessHours() });
}

const window = z.tuple([z.string(), z.string()]);
const scheduleSchema = z
  .object({
    mon: z.array(window), tue: z.array(window), wed: z.array(window), thu: z.array(window),
    fri: z.array(window), sat: z.array(window), sun: z.array(window),
  })
  .partial();

const schema = z.object({
  name: z.string().trim().min(1).max(60),
  schedule: scheduleSchema.optional(),
  holidays: z.array(z.string()).optional(),
});

// POST: create a business-hours schedule (System Admin only).
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid schedule.');
  return json({ businessHours: await createBusinessHours(parsed.data) }, 201);
}
