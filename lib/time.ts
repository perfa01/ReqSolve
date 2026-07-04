/** Small date helpers so the UI shows real, derived timestamps (no fixed strings). */

import { DEFAULT_SETTINGS } from './settings/shared';
import type { RequestPriority, RequestStatus } from './types';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Active locale for date formatting, set from system settings on load.
    Empty string ⇒ the runtime's default locale. */
let activeLocale: string | undefined;
/** Sets the locale used by the date helpers (blank/whitespace ⇒ runtime default). */
export function setDateLocale(locale: string | undefined): void {
  activeLocale = locale && locale.trim() ? locale.trim() : undefined;
}
function loc(): string | undefined {
  return activeLocale;
}

/** "just now" / "12m ago" / "3h ago" / "2 days ago" / a date for older. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  const diff = now - then;
  if (diff < MIN) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MIN)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  const days = Math.floor(diff / DAY);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(loc());
}

/** Absolute, human timestamp for timeline entries: "Today · 09:02" / "12 Jun · 14:30". */
export function timelineStamp(iso: string, now: number = Date.now()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const sameDay = new Date(now).toDateString() === d.toDateString();
  if (sameDay) return `Today · ${time}`;
  const yesterday = new Date(now - DAY).toDateString() === d.toDateString();
  if (yesterday) return `Yesterday · ${time}`;
  return `${d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' })} · ${time}`;
}

/** Short clock label, e.g. for chat messages. */
export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
}

/** A localizable due/SLA descriptor: an i18n key under the `sla` namespace plus
 *  any numeric params. The UI formats it with its translator so the text is
 *  shown in the active language (no hardcoded English leaking into the German UI). */
export interface SlaDescriptor {
  key: 'met' | 'overdue' | 'dueMin' | 'dueHour' | 'dueDay';
  params?: { m?: number; h?: number; d?: number };
  soon: boolean;
}

/**
 * Derives an SLA / due descriptor. Uses an explicit due date when set, otherwise
 * falls back to a window derived from creation time and priority. The caller
 * translates `key` (with `params`) via the `sla` message namespace.
 */
export function slaLabel(
  createdAt: string,
  priority: RequestPriority,
  status: RequestStatus,
  dueAt: string | null = null,
  slaHours: Record<RequestPriority, number> = DEFAULT_SETTINGS.sla.hours,
  now: number = Date.now(),
  isClosed?: (status: string) => boolean,
): SlaDescriptor {
  // A closed ticket has met (stopped) its SLA clock. Which statuses count as
  // closed is admin-configurable, so callers pass the predicate; fall back to
  // the built-in 'resolved'/'closed' keys when none is supplied.
  const closed = isClosed ? isClosed(status) : status === 'resolved' || status === 'closed';
  if (closed) return { key: 'met', soon: false };
  // Fall back through the configured hours → built-in default for this priority →
  // the built-in 'normal' window, so a custom priority with no SLA mapping never
  // yields undefined (which produced "Due in NaN d" and a never-overdue ticket). (audit B2)
  const hours = slaHours[priority] ?? DEFAULT_SETTINGS.sla.hours[priority] ?? DEFAULT_SETTINGS.sla.hours.normal;
  const due = dueAt ? new Date(dueAt).getTime() : new Date(createdAt).getTime() + hours * HOUR;
  const diff = due - now;
  if (diff <= 0) return { key: 'overdue', soon: true };
  if (diff < HOUR) return { key: 'dueMin', params: { m: Math.max(1, Math.round(diff / MIN)) }, soon: true };
  if (diff < DAY) {
    const h = Math.round(diff / HOUR);
    return { key: 'dueHour', params: { h }, soon: h <= 4 };
  }
  return { key: 'dueDay', params: { d: Math.round(diff / DAY) }, soon: false };
}

/** A localizable first-response descriptor (translated under the `sla` namespace). */
export interface FirstResponseDescriptor {
  key: 'frOnTime' | 'frLate' | 'frOverdue' | 'frDueMin' | 'frDueHour' | 'frDueDay';
  params?: { m?: number; h?: number; d?: number };
  soon: boolean;
  met: boolean;
}

/**
 * Derives a first-response descriptor from the response target and the time the
 * first agent reply actually went out. Returns null when the plan sets no
 * response target and no reply has been sent yet (nothing to show).
 */
export function firstResponseLabel(
  responseDueAt: string | null,
  firstResponseAt: string | null,
  now: number = Date.now(),
): FirstResponseDescriptor | null {
  if (firstResponseAt) {
    const onTime = !responseDueAt || new Date(firstResponseAt).getTime() <= new Date(responseDueAt).getTime();
    return { key: onTime ? 'frOnTime' : 'frLate', soon: false, met: onTime };
  }
  if (!responseDueAt) return null;
  const diff = new Date(responseDueAt).getTime() - now;
  if (diff <= 0) return { key: 'frOverdue', soon: true, met: false };
  if (diff < HOUR) return { key: 'frDueMin', params: { m: Math.max(1, Math.round(diff / MIN)) }, soon: true, met: false };
  if (diff < DAY) {
    const h = Math.round(diff / HOUR);
    return { key: 'frDueHour', params: { h }, soon: h <= 4, met: false };
  }
  return { key: 'frDueDay', params: { d: Math.round(diff / DAY) }, soon: false, met: false };
}
