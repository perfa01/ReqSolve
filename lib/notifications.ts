/** In-app + email notifications for agents. Server-only. */

import 'server-only';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from './db';
import { departmentMembers, notifications, ticketWatchers, tickets, users } from './db/schema';
import { sendNotificationEmail } from './email/send';
import { getSystemSettings } from './settings/system';
import { permissionsForUser } from './roles';
import { type DeptScope } from './access';
import enMessages from '@/messages/en.json';
import deMessages from '@/messages/de.json';

/**
 * Resolve a `notif`-namespace message in the given locale and interpolate
 * {placeholder} params. Reads straight from the message JSON so it works in any
 * server context (request handler or background poller) — unlike next-intl's
 * request-scoped helpers. Falls back to the key itself if missing.
 */
function notifText(locale: 'en' | 'de', key: string, params?: Record<string, string | number>): string {
  const root = (locale === 'de' ? deMessages : enMessages).notif as Record<string, unknown>;
  let cur: unknown = root;
  for (const part of key.split('.')) cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined;
  let s = typeof cur === 'string' ? cur : key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/**
 * A notification is visible only if its referenced ticket is still in the viewer's
 * departments, or it references no ticket (general notice). This prevents residual
 * cross-department leakage — e.g. a ticket the user watched is transferred to another
 * department, after which its old notifications must no longer show its subject/body.
 * Returns a predicate over a LEFT JOIN of notifications→tickets on the payload ticketId.
 */
function notificationScopeCond(scope: DeptScope): ReturnType<typeof or> | undefined {
  const noTicket = sql`${notifications.payload}->>'ticketId' IS NULL`;
  if (scope === 'ALL') return undefined;
  if (scope.length === 0) return or(noTicket);
  return or(noTicket, inArray(tickets.departmentId, scope));
}
const NOTIF_TICKET_JOIN = sql`${tickets.id} = ${notifications.payload}->>'ticketId'`;

/** The event that triggered a notification (also keys per-event channel prefs). */
export type NotificationType = 'assigned' | 'reply' | 'escalation' | 'status' | 'mention' | 'import';

/** Per-event channel prefs (defaults to on for events not in the matrix). */
async function channelsFor(type: NotificationType): Promise<{ inApp: boolean; email: boolean }> {
  const { notifications } = await getSystemSettings();
  return (notifications as Record<string, { inApp: boolean; email: boolean }>)[type] ?? { inApp: true, email: true };
}

/**
 * Localizable text for a notification: a pair of message keys (under the `notif`
 * namespace) plus their interpolation params. Stored in the payload so the title
 * and body are rendered in the *viewer's* language — the in-app bell translates
 * at render time, and the email is translated into the recipient's saved locale.
 * The plain `title`/`body` remain as an English fallback (and cover legacy rows
 * written before this field existed).
 */
export interface NotificationI18n {
  titleKey: string;
  bodyKey: string;
  params?: Record<string, string | number>;
}

/** A notification flattened for the in-app bell (payload unpacked). */
export interface NotificationClient {
  id: string;
  type: NotificationType;
  ticketId: string | null;
  title: string;
  body: string;
  i18n?: NotificationI18n;
  readAt: string | null;
  createdAt: string;
}

interface Payload {
  ticketId?: string;
  title: string;
  body: string;
  i18n?: NotificationI18n;
}

/** Records an in-app notification and, if the agent opted in, emails them too. */
export async function notify(
  userId: string,
  type: NotificationType,
  payload: Payload,
  opts: { email?: boolean } = {},
): Promise<void> {
  try {
    const ch = await channelsFor(type);
    if (ch.inApp) await db.insert(notifications).values({ userId, type, payload });
    if (opts.email && ch.email) {
      const [u] = await db
        .select({ email: users.email, on: users.emailNotifications, locale: users.locale })
        .from(users)
        .where(eq(users.id, userId));
      if (u?.on && u.email) {
        // Email goes out now, so localize it into the recipient's saved language.
        const loc = u.locale === 'de' ? 'de' : 'en';
        const subject = payload.i18n ? notifText(loc, payload.i18n.titleKey, payload.i18n.params) : payload.title;
        const body = payload.i18n ? notifText(loc, payload.i18n.bodyKey, payload.i18n.params) : payload.body;
        // Deep link straight to the ticket. Background senders (poller, automation)
        // have no request origin, so build it from APP_URL.
        let link = '';
        if (payload.ticketId) {
          const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
          link = `\n\n${notifText(loc, 'openTicket')}: ${base}/?ticket=${encodeURIComponent(payload.ticketId)}`;
        }
        await sendNotificationEmail(u.email, subject, `${body}${link}\n\n— ReqSolve`);
      }
    }
  } catch (e) {
    console.error('[reqsolve] notify failed:', (e as Error).message);
  }
}

/**
 * Notifies @-mentioned agents on a ticket note — but ONLY those who can actually
 * access the ticket's department (a member, or a system admin). A mentioned user
 * who can't reach the department is skipped, so a mention can never leak a
 * ticket's subject/content across the isolation boundary. Skips the actor.
 */
export async function notifyMentions(
  ticketId: string,
  departmentId: string | null,
  subject: string,
  userIds: string[],
  actor: { id: string | null; name: string },
): Promise<void> {
  const ids = [...new Set(userIds)].filter((id) => id && id !== actor.id);
  if (!ids.length) return;
  const rows = await db
    .select({ id: users.id, role: users.role, roleId: users.roleId, isActive: users.isActive })
    .from(users)
    .where(inArray(users.id, ids));
  for (const u of rows) {
    if (!u.isActive) continue;
    const perms = await permissionsForUser(u);
    let canAccess = perms.includes('*') || perms.includes('departments.all');
    if (!canAccess && departmentId) {
      const [m] = await db
        .select({ d: departmentMembers.departmentId })
        .from(departmentMembers)
        .where(and(eq(departmentMembers.userId, u.id), eq(departmentMembers.departmentId, departmentId)));
      canAccess = !!m;
    }
    if (!canAccess) continue;
    await notify(
      u.id,
      'mention',
      {
        ticketId,
        title: `${actor.name} mentioned you on ${ticketId}`,
        body: `${actor.name} mentioned you in a note on ${ticketId} (${subject}).`,
        i18n: { titleKey: 'item.mention.title', bodyKey: 'item.mention.body', params: { ref: ticketId, by: actor.name, subject } },
      },
      { email: true },
    );
  }
}

/** Notify everyone watching/assigned on a ticket (except an optional actor). */
export async function notifyTicketFollowers(
  ticketId: string,
  type: NotificationType,
  payload: Payload,
  opts: { exclude?: string | null; email?: boolean } = {},
): Promise<void> {
  const [t] = await db.select({ assigneeId: tickets.assigneeId }).from(tickets).where(eq(tickets.id, ticketId));
  const watchers = await db.select({ userId: ticketWatchers.userId }).from(ticketWatchers).where(eq(ticketWatchers.ticketId, ticketId));
  const recipients = new Set<string>();
  if (t?.assigneeId) recipients.add(t.assigneeId);
  for (const w of watchers) recipients.add(w.userId);
  if (opts.exclude) recipients.delete(opts.exclude);
  for (const uid of recipients) await notify(uid, type, payload, { email: opts.email });
}

/** A user's recent notifications, hiding any whose ticket left their scope. */
export async function listNotifications(userId: string, scope: DeptScope, limit = 30): Promise<NotificationClient[]> {
  const cond = notificationScopeCond(scope);
  const rows = await db
    .select({ id: notifications.id, type: notifications.type, payload: notifications.payload, readAt: notifications.readAt, createdAt: notifications.createdAt })
    .from(notifications)
    .leftJoin(tickets, NOTIF_TICKET_JOIN)
    .where(cond ? and(eq(notifications.userId, userId), cond) : eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
  return rows.map((r) => {
    const p = (r.payload as Payload) ?? { title: '', body: '' };
    return {
      id: r.id,
      type: r.type as NotificationType,
      ticketId: p.ticketId ?? null,
      title: p.title ?? '',
      body: p.body ?? '',
      i18n: p.i18n,
      readAt: r.readAt ? r.readAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

/** Count of a user's unread notifications visible within `scope` (bell badge). */
export async function unreadCount(userId: string, scope: DeptScope): Promise<number> {
  const cond = notificationScopeCond(scope);
  const base = and(eq(notifications.userId, userId), isNull(notifications.readAt));
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .leftJoin(tickets, NOTIF_TICKET_JOIN)
    .where(cond ? and(base, cond) : base);
  return Number(row?.n ?? 0);
}

/** Marks one notification read (scoped to its owner). */
export async function markRead(userId: string, id: string): Promise<void> {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}

/** Marks all of a user's unread notifications read. */
export async function markAllRead(userId: string): Promise<void> {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}
