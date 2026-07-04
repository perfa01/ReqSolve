/** Configurable email templates & autoresponders. Server-only. */

import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { emailTemplates, tickets } from '../db/schema';
import { getSystemSettings } from '../settings/system';
import { sendNotificationEmail } from './send';

/** Catalog of the templates ReqSolve can send automatically. Each lists the
    variables an admin may use as {{name}} in the subject/body. */
export const TEMPLATE_DEFS = [
  {
    type: 'new_ticket',
    label: 'New ticket autoresponder',
    desc: 'Sent to the requester when a new ticket is opened from email, confirming you received it.',
    vars: ['ticket_id', 'subject', 'requester_name', 'instance_name'],
    defaultSubject: 'We received your request [{{ticket_id}}]',
    defaultBody:
      'Hi {{requester_name}},\n\n' +
      'Thanks for getting in touch. We’ve opened ticket {{ticket_id}} for “{{subject}}” and a member of our team will get back to you soon.\n\n' +
      'You can reply to this email to add more information.\n\n' +
      '— {{instance_name}}',
  },
  {
    type: 'ticket_resolved',
    label: 'Ticket resolved notice',
    desc: 'Sent to the requester when a ticket moves into a resolved/closed status.',
    vars: ['ticket_id', 'subject', 'requester_name', 'instance_name'],
    defaultSubject: 'Your request has been resolved [{{ticket_id}}]',
    defaultBody:
      'Hi {{requester_name}},\n\n' +
      'Your ticket {{ticket_id}} (“{{subject}}”) has been marked as resolved. If you still need help, just reply to this email and we’ll reopen it.\n\n' +
      '— {{instance_name}}',
  },
] as const;

/** One of the known automatic-template types (from TEMPLATE_DEFS). */
export type TemplateType = (typeof TEMPLATE_DEFS)[number]['type'];

/** A stored template's editable fields as returned to the admin UI. */
export interface TemplateDef {
  type: string;
  subject: string;
  body: string;
  enabled: boolean;
  updatedAt: string;
}

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  // Seed each known type if missing. Autoresponders default to OFF so adding
  // this feature never starts emailing requesters until an admin opts in.
  for (const d of TEMPLATE_DEFS) {
    await db
      .insert(emailTemplates)
      .values({ type: d.type, subject: d.defaultSubject, body: d.defaultBody, enabled: false })
      .onConflictDoNothing();
  }
  seeded = true;
}

/** Lists all templates, seeding the known types on first access. */
export async function listTemplates(): Promise<TemplateDef[]> {
  await ensureSeeded();
  const rows = await db.select().from(emailTemplates).orderBy(asc(emailTemplates.type));
  return rows.map((r) => ({ type: r.type, subject: r.subject, body: r.body, enabled: r.enabled, updatedAt: r.updatedAt.toISOString() }));
}

/** Loads a single template by type, or null if unknown. */
export async function getTemplate(type: string): Promise<TemplateDef | null> {
  await ensureSeeded();
  const [r] = await db.select().from(emailTemplates).where(eq(emailTemplates.type, type));
  return r ? { type: r.type, subject: r.subject, body: r.body, enabled: r.enabled, updatedAt: r.updatedAt.toISOString() } : null;
}

/** Updates a template's subject/body/enabled flag; returns the new state. */
export async function updateTemplate(
  type: string,
  patch: { subject?: string; body?: string; enabled?: boolean },
): Promise<TemplateDef | null> {
  await ensureSeeded();
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.subject !== undefined) set.subject = patch.subject;
  if (patch.body !== undefined) set.body = patch.body;
  if (patch.enabled !== undefined) set.enabled = patch.enabled;
  const [r] = await db.update(emailTemplates).set(set).where(eq(emailTemplates.type, type)).returning();
  return r ? { type: r.type, subject: r.subject, body: r.body, enabled: r.enabled, updatedAt: r.updatedAt.toISOString() } : null;
}

/** Replaces {{var}} tokens; unknown tokens collapse to an empty string. */
export function fillTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => vars[k] ?? '');
}

/** Sends a template to a ticket's requester if the template is enabled and the
    requester has an email. Best-effort — never throws into the caller. */
async function sendTemplateToRequester(type: TemplateType, ticketId: string): Promise<boolean> {
  try {
    const tpl = await getTemplate(type);
    if (!tpl || !tpl.enabled) return false;
    const [t] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
    if (!t || !t.requesterEmail) return false;
    const vars: Record<string, string> = {
      ticket_id: t.id,
      subject: t.subject,
      requester_name: t.requesterName || 'there',
      instance_name: (await getSystemSettings()).general.instanceName || 'ReqSolve',
    };
    return await sendNotificationEmail(t.requesterEmail, fillTemplate(tpl.subject, vars), fillTemplate(tpl.body, vars));
  } catch (e) {
    console.error('[reqsolve] template send failed:', type, (e as Error).message);
    return false;
  }
}

/** Sends the new-ticket autoresponder to the requester (if enabled). */
export const sendNewTicketAutoresponse = (ticketId: string) => sendTemplateToRequester('new_ticket', ticketId);
/** Sends the ticket-resolved notice to the requester (if enabled). */
export const sendTicketResolvedNotice = (ticketId: string) => sendTemplateToRequester('ticket_resolved', ticketId);
