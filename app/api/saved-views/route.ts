/** Per-agent saved inbox views: list and create. Always scoped to the signed-in user. */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { createSavedView, listSavedViews } from '@/lib/savedViews';

export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ views: await listSavedViews(auth.id) });
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return error('A name is required.');
  const filters = body.filters && typeof body.filters === 'object' ? body.filters : {};
  const view = await createSavedView(auth.id, name, filters);
  return json({ view }, 201);
}
