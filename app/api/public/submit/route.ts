/**
 * Public web-form submission (unauthenticated): creates a ticket from the form,
 * then runs automation + optional auto-ack. Rate-limited and honeypot-guarded.
 */
import { json, error, validateEmail, rateLimit, clientKey } from '@/lib/api';
import { getSystemSettings } from '@/lib/settings/system';
import { getHelpTopic } from '@/lib/helpTopics';
import { createTicket } from '@/lib/tickets';
import { applyAutomation } from '@/lib/rules';
import { sendNewTicketAutoresponse } from '@/lib/email/templates';

// Public, unauthenticated ticket submission. Rate-limited + honeypot-guarded.
export async function POST(req: Request) {
  const { webform, automation } = await getSystemSettings();
  if (!webform.enabled) return error('The web form is not available.', 404);

  // 5 submissions per 10 minutes per IP.
  if (!rateLimit(clientKey(req, 'webform'), 5, 10 * 60_000)) {
    return error('Too many submissions. Please try again later.', 429);
  }

  const body = await req.json().catch(() => ({}));
  if (typeof body.company === 'string' && body.company.trim()) return json({ ok: true }); // honeypot: silently accept

  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : '';
  const requesterName = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const requesterEmail = validateEmail(body.email);
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 10000) : '';

  if (!subject) return error('A subject is required.');
  if (!requesterName) return error('Your name is required.');
  if (!requesterEmail) return error('A valid email is required.');
  if (!message) return error('A message is required.');

  let helpTopicId: string | null = null;
  if (body.helpTopicId && webform.showHelpTopic) {
    if (await getHelpTopic(body.helpTopicId)) helpTopicId = body.helpTopicId;
  }
  const customFields = body.customFields && typeof body.customFields === 'object' ? (body.customFields as Record<string, unknown>) : undefined;

  const ticket = await createTicket(
    { subject, requesterName, requesterEmail, helpTopicId, customFields, channel: 'Web form', message, source: 'webform' },
    { id: null, name: requesterName },
  );
  await applyAutomation(ticket.id);
  if (automation.autoAck) await sendNewTicketAutoresponse(ticket.id);

  // Don't leak the internal ticket id/details to the public.
  return json({ ok: true });
}
