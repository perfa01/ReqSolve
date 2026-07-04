// Lists the notification email templates plus their definitions for the admin editor.
import { isResponse, json, requireAdmin } from '@/lib/api';
import { TEMPLATE_DEFS, listTemplates } from '@/lib/email/templates';

// Returns all templates and their static defs (admin only).
export async function GET() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  return json({ templates: await listTemplates(), defs: TEMPLATE_DEFS });
}
