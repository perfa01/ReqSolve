// Ticket custom-field configuration (collection): list and create.
// Custom fields are global; writes are admin-only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { FIELD_TYPES, createCustomField, listActiveCustomFields, listCustomFields } from '@/lib/customFields';

// GET: list custom fields; ?active=1 returns only active fields (e.g. for the request form).
// Any authenticated user.
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const active = new URL(req.url).searchParams.get('active') === '1';
  return json({ fields: active ? await listActiveCustomFields() : await listCustomFields() });
}

const schema = z.object({
  label: z.string().trim().min(1).max(60),
  type: z.enum(FIELD_TYPES as [string, ...string[]]).optional(),
  options: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  required: z.boolean().optional(),
  showOnForm: z.boolean().optional(),
});

// POST: create a custom field (System Admin only).
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid field.');
  return json({ field: await createCustomField(parsed.data as never) }, 201);
}
