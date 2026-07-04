// System settings: any agent may read; only admins may patch. Zod-validated per section.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { getSystemSettings, saveSystemSettings } from '@/lib/settings/system';

// Any signed-in agent may read settings (the UI needs values like SLA hours,
// instance name, date format); only admins may change them.
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ settings: await getSystemSettings() });
}

const priorityHours = z.object({
  urgent: z.number().int().min(1).max(8760),
  high: z.number().int().min(1).max(8760),
  normal: z.number().int().min(1).max(8760),
  low: z.number().int().min(1).max(8760),
}).partial();

const schema = z
  .object({
    general: z
      .object({
        instanceName: z.string().trim().min(1).max(60),
        ticketPrefix: z.string().trim().regex(/^[A-Z0-9]{1,8}$/, 'Use 1–8 uppercase letters/digits.'),
        timezone: z.string().max(64),
        dateFormat: z.enum(['auto', 'dmy', 'mdy', 'iso']),
        locale: z.string().max(35),
        logoUrl: z.string().max(2_000_000), // data URL allowed
      })
      .partial(),
    sla: z.object({ hours: priorityHours }).partial(),
    behavior: z
      .object({
        ticketFollowsAgentTeam: z.boolean(),
        suppressSelfAssignNotice: z.boolean(),
        stripQuotedReplies: z.boolean(),
        allowReopen: z.boolean(),
      })
      .partial(),
    automation: z
      .object({
        autoCloseDays: z.number().int().min(0).max(365),
        requireResolveReason: z.boolean(),
        autoAck: z.boolean(),
      })
      .partial(),
    escalation: z
      .object({
        enabled: z.boolean(),
        raisePriorityOnBreach: z.boolean(),
        notifyManagerOnBreach: z.boolean(),
      })
      .partial(),
    attachments: z
      .object({
        maxMb: z.number().int().min(1).max(200),
        blockedExtensions: z.array(z.string().regex(/^[a-z0-9]{1,12}$/i)).max(100),
      })
      .partial(),
    auth: z
      .object({
        sessionDays: z.number().int().min(1).max(365),
        loginAttempts: z.number().int().min(3).max(100),
        loginWindowMinutes: z.number().int().min(1).max(1440),
      })
      .partial(),
    ai: z
      .object({
        similarityThreshold: z.number().int().min(0).max(100),
        showMatchPercent: z.boolean(),
      })
      .partial(),
    webform: z
      .object({
        enabled: z.boolean(),
        title: z.string().trim().min(1).max(120),
        intro: z.string().max(1000),
        confirmation: z.string().max(1000),
        showHelpTopic: z.boolean(),
      })
      .partial(),
    notifications: z
      .object({
        assigned: z.object({ inApp: z.boolean(), email: z.boolean() }),
        reply: z.object({ inApp: z.boolean(), email: z.boolean() }),
        escalation: z.object({ inApp: z.boolean(), email: z.boolean() }),
      })
      .partial(),
    gdpr: z.object({ retentionDays: z.number().int().min(0).max(3650) }).partial(),
  })
  .partial();

// Validates and persists a partial settings update (admin only).
export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid settings.');
  const next = await saveSystemSettings(parsed.data as never);
  return json({ settings: next });
}
