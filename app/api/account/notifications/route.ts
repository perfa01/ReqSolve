/**
 * Account: the signed-in agent's email-notification preference.
 */
import { eq } from 'drizzle-orm';
import { isResponse, json, requireUser } from '@/lib/api';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';

// Per-agent toggle for email notifications.
export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const b = await req.json().catch(() => ({}));
  const on = !!b.emailNotifications;
  await db.update(users).set({ emailNotifications: on, updatedAt: new Date() }).where(eq(users.id, auth.id));
  return json({ ok: true, emailNotifications: on });
}
