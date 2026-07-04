/** Delete one of the signed-in agent's saved views. */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { deleteSavedView } from '@/lib/savedViews';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const ok = await deleteSavedView(auth.id, params.id);
  if (!ok) return error('Not found.', 404);
  return json({ ok: true });
}
