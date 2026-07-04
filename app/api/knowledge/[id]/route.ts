/**
 * Single KB entry: read (any agent), edit and delete (kb.manage). All handlers
 * are department-scoped — an entry outside the caller's departments is "not found".
 */
import { error, isResponse, json, requirePermission, requireUser } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { deleteKnowledge, getKnowledge, updateKnowledge } from '@/lib/knowledge';

// Fetch one KB entry. Session required; scoped to the viewer's departments.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: an entry outside the viewer's departments is "not found".
  const entry = await getKnowledge(params.id, departmentScope(auth));
  if (!entry) return error('Entry not found.', 404);
  return json({ entry });
}

// Update an entry's title/category/content/status. Requires kb.manage; scoped.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requirePermission('kb.manage');
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const patch: { title?: string; category?: string; content?: string; status?: 'active' | 'outdated' } = {};
  if (body.title !== undefined) {
    if (!String(body.title).trim()) return error('A title is required.');
    patch.title = String(body.title).trim();
  }
  if (body.category !== undefined) patch.category = String(body.category).trim() || 'General';
  if (body.content !== undefined) {
    if (!String(body.content).trim()) return error('Content is required.');
    patch.content = String(body.content).trim();
  }
  if (body.status === 'active' || body.status === 'outdated') patch.status = body.status;
  // The diagram is auto-drafted in updateKnowledge when the content changes — not
  // accepted from the client.

  // Scoped: editing an entry outside the caller's departments returns 404.
  const entry = await updateKnowledge(params.id, patch, auth.id, departmentScope(auth));
  if (!entry) return error('Entry not found.', 404);
  return json({ entry });
}

// Delete an entry. Requires kb.manage; scoped.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requirePermission('kb.manage');
  if (isResponse(auth)) return auth;
  // Scoped: deleting an entry outside the caller's departments returns 404 (not a silent ok).
  const ok = await deleteKnowledge(params.id, departmentScope(auth));
  if (!ok) return error('Entry not found.', 404);
  return json({ ok: true });
}
