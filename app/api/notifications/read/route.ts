// Marks the caller's notifications read — one by id, or all of them.
import { isResponse, json, requireUser } from '@/lib/api';
import { markAllRead, markRead } from '@/lib/notifications';

// Marks one notification read ({ id }) or all of the user's ({} / no id); scoped to the caller.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const b = await req.json().catch(() => ({}));
  if (typeof b.id === 'string') await markRead(auth.id, b.id);
  else await markAllRead(auth.id);
  return json({ ok: true });
}
