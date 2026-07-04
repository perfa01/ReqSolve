// Single-rule API: toggle/full-edit (PATCH) and delete. Admin only.
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deleteRule, setRuleEnabled, updateRule } from '@/lib/rules';

/** PATCH /api/rules/:id — toggle a rule on/off, or apply a full edit. Admin only. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));

  // Cheap path: just flipping the on/off switch on a card.
  if (Object.keys(body).length === 1 && typeof body.enabled === 'boolean') {
    const rule = await setRuleEnabled(params.id, body.enabled);
    if (!rule) return error('Rule not found.', 404);
    return json({ rule });
  }

  // Full edit from the overview form.
  const name = typeof body.name === 'string' ? body.name : '';
  const when = typeof body.when === 'string' ? body.when : '';
  const keywords = Array.isArray(body.keywords) ? body.keywords.map(String) : [];
  const channels = Array.isArray(body.channels) ? body.channels.map(String) : [];
  const assignUserId = typeof body.assignUserId === 'string' && body.assignUserId ? body.assignUserId : null;
  const departmentId = typeof body.departmentId === 'string' && body.departmentId ? body.departmentId : null;
  const priority = typeof body.priority === 'string' && body.priority ? body.priority : null;
  const tags = Array.isArray(body.tags) ? body.tags.map(String) : [];
  const enabled = typeof body.enabled === 'boolean' ? body.enabled : true;

  const hasAction = !!assignUserId || !!departmentId || !!priority || tags.some((t: string) => t.trim());
  if (!hasAction) return error('A rule needs at least one action.');

  const rule = await updateRule(params.id, { name, when, keywords, channels, enabled, assignUserId, departmentId, priority, tags });
  if (!rule) return error('Rule not found.', 404);
  return json({ rule });
}

/** DELETE /api/rules/:id — delete a routing rule. Admin only. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  await deleteRule(params.id);
  return json({ ok: true });
}
