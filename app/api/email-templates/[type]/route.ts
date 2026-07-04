// Edits a single notification email template (subject/body/enabled), keyed by template type.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { updateTemplate } from '@/lib/email/templates';

const schema = z.object({
  subject: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(8000).optional(),
  enabled: z.boolean().optional(),
});

// Updates the template of the given type (admin only); 404 if no such type.
export async function PATCH(req: Request, { params }: { params: { type: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid template.');
  const tpl = await updateTemplate(params.type, parsed.data);
  if (!tpl) return error('Template not found.', 404);
  return json({ template: tpl });
}
