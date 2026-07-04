/**
 * Weekly insights (dashboard): turns this week's aggregate ticket metrics into a
 * short plain-language brief. Session + department-scoped (the metrics only count
 * tickets in the viewer's departments). Gated by the `summary` AI feature toggle.
 */
import { cookies } from 'next/headers';
import { isResponse, json, requireUser } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { weeklyInsights } from '@/lib/ai';
import { ticketMetrics } from '@/lib/tickets';
import { getAISettings } from '@/lib/settings';

export async function POST() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  if (!(await getAISettings()).features.summary) return json({ ok: false, reason: 'not_configured' });

  const stats = await ticketMetrics(departmentScope(auth));
  const locale = cookies().get('NEXT_LOCALE')?.value === 'de' ? 'de' : 'en';
  const res = await weeklyInsights(stats, locale);
  if (!res.ok) return json({ ok: false, reason: res.reason, message: res.message });
  return json({ ok: true, summary: res.data.summary });
}
