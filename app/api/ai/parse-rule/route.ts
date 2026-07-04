/**
 * AI assist for the routing-rule builder: turns a plain-language instruction
 * into a structured rule preview. Admin only (rules are global config).
 */
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { parseRoutingRule } from '@/lib/ai';
import { listDepartments } from '@/lib/departments';
import { listUsers } from '@/lib/auth';
import { resolveRule } from '@/lib/rules';
import { enabledChannelKeys } from '@/lib/channels';

// Parses a plain-language instruction into a structured, resolved rule preview.
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return error('An instruction is required.');

  const [departments, users, channels] = await Promise.all([listDepartments(), listUsers(), enabledChannelKeys()]);
  const result = await parseRoutingRule(text, {
    users: users.filter((u) => u.active).map((u) => u.name),
    departments: departments.map((d) => d.name),
    channels,
  });
  if (!result.ok) return json({ ok: false, reason: result.reason, message: result.message });

  const preview = await resolveRule(result.data);
  return json({ ok: true, preview });
}
