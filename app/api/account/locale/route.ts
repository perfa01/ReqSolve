/**
 * Account: change the signed-in agent's UI language. Persists per user and
 * sets NEXT_LOCALE so the preference follows them across sessions/devices.
 */
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';

const LOCALES = ['en', 'de'] as const;

// Persists the signed-in user's UI language (per user, across sessions) and sets
// the NEXT_LOCALE cookie so the next render uses it. Presentation only.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));
  const locale = LOCALES.includes(body.locale) ? (body.locale as (typeof LOCALES)[number]) : null;
  if (!locale) return error('Invalid locale.');
  await db.update(users).set({ locale, updatedAt: new Date() }).where(eq(users.id, auth.id));
  cookies().set('NEXT_LOCALE', locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return json({ ok: true, locale });
}
