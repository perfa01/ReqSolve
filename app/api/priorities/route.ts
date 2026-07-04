// Ticket priority configuration (collection): list and create.
// Priorities are global, so writes are admin-only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { createPriority, listPriorities } from '@/lib/priorities';

// GET: list all priorities (any authenticated user).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ priorities: await listPriorities() });
}

const schema = z.object({
  label: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isDefault: z.boolean().optional(),
});

// POST: create a priority (System Admin only).
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid priority.');
  return json({ priority: await createPriority(parsed.data) }, 201);
}
