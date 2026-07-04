/** SLA plans & business hours. Server-only.
 *
 * An SLA plan defines a resolution (and optional first-response) target in
 * minutes, optionally counted only within a business-hours schedule. Tickets
 * inherit their department's default plan at creation, which sets a real due
 * date that the inbox/SLA labels already read. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { businessHours, slaPlans } from './db/schema';

/** Weekday key used by business-hours schedules. */
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
/** All weekday keys, Monday-first. */
export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** Per-day list of [open, close] "HH:MM" windows ("24:00" allowed as end). */
export type WeekSchedule = Partial<Record<DayKey, [string, string][]>>;

/** A named working-hours schedule (with holidays) that SLA plans count against. */
export interface BusinessHoursDef {
  id: string;
  name: string;
  schedule: WeekSchedule;
  holidays: string[]; // ISO yyyy-mm-dd
}

/** An SLA plan: response/resolution targets, optionally on a business-hours clock. */
export interface SlaPlanDef {
  id: string;
  name: string;
  responseMinutes: number | null;
  resolutionMinutes: number | null;
  businessHoursId: string | null;
}

const WORKWEEK: WeekSchedule = {
  mon: [['09:00', '17:00']],
  tue: [['09:00', '17:00']],
  wed: [['09:00', '17:00']],
  thu: [['09:00', '17:00']],
  fri: [['09:00', '17:00']],
};

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(businessHours);
  if (Number(n) === 0) {
    await db.insert(businessHours).values([
      { name: '24/7', schedule: {}, holidays: [] },
      { name: 'Business hours (Mon–Fri 9–5)', schedule: WORKWEEK, holidays: [] },
    ]).onConflictDoNothing();
  }
  const [{ m }] = await db.select({ m: sql<number>`count(*)::int` }).from(slaPlans);
  if (Number(m) === 0) {
    await db.insert(slaPlans).values([
      { name: 'Standard (24h)', resolutionMinutes: 24 * 60, responseMinutes: 8 * 60 },
      { name: 'Priority (8h)', resolutionMinutes: 8 * 60, responseMinutes: 2 * 60 },
      { name: 'Urgent (4h)', resolutionMinutes: 4 * 60, responseMinutes: 60 },
    ]).onConflictDoNothing();
  }
  seeded = true;
}

/* ── business hours CRUD ── */
function toBh(r: typeof businessHours.$inferSelect): BusinessHoursDef {
  return { id: r.id, name: r.name, schedule: (r.schedule as WeekSchedule) ?? {}, holidays: (r.holidays as string[]) ?? [] };
}

/** All business-hours schedules (seeds the defaults on first use). */
export async function listBusinessHours(): Promise<BusinessHoursDef[]> {
  await ensureSeeded();
  return (await db.select().from(businessHours).orderBy(asc(businessHours.name))).map(toBh);
}
/** A single business-hours schedule by id, or null. */
export async function getBusinessHours(id: string): Promise<BusinessHoursDef | null> {
  await ensureSeeded();
  const [r] = await db.select().from(businessHours).where(eq(businessHours.id, id));
  return r ? toBh(r) : null;
}
/** Creates a business-hours schedule (defaults to Mon–Fri 9–5). */
export async function createBusinessHours(input: { name: string; schedule?: WeekSchedule; holidays?: string[] }): Promise<BusinessHoursDef> {
  await ensureSeeded();
  const [r] = await db.insert(businessHours).values({ name: input.name.trim(), schedule: input.schedule ?? WORKWEEK, holidays: input.holidays ?? [] }).returning();
  return toBh(r);
}
/** Patches a business-hours schedule (no-op patch returns it unchanged). */
export async function updateBusinessHours(id: string, patch: { name?: string; schedule?: WeekSchedule; holidays?: string[] }): Promise<BusinessHoursDef | null> {
  await ensureSeeded();
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name.trim();
  if (patch.schedule !== undefined) set.schedule = patch.schedule;
  if (patch.holidays !== undefined) set.holidays = patch.holidays;
  if (Object.keys(set).length === 0) return getBusinessHours(id);
  const [r] = await db.update(businessHours).set(set).where(eq(businessHours.id, id)).returning();
  return r ? toBh(r) : null;
}
/** Deletes a schedule, refusing if an SLA plan still references it. */
export async function deleteBusinessHours(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  const inUse = await db.select({ id: slaPlans.id }).from(slaPlans).where(eq(slaPlans.businessHoursId, id)).limit(1);
  if (inUse.length) return { ok: false, error: 'This schedule is used by an SLA plan.' };
  await db.delete(businessHours).where(eq(businessHours.id, id));
  return { ok: true };
}

/* ── SLA plan CRUD ── */
function toPlan(r: typeof slaPlans.$inferSelect): SlaPlanDef {
  return { id: r.id, name: r.name, responseMinutes: r.responseMinutes, resolutionMinutes: r.resolutionMinutes, businessHoursId: r.businessHoursId };
}

/** All SLA plans (seeds the defaults on first use). */
export async function listSlaPlans(): Promise<SlaPlanDef[]> {
  await ensureSeeded();
  return (await db.select().from(slaPlans).orderBy(asc(slaPlans.name))).map(toPlan);
}
/** A single SLA plan by id, or null. */
export async function getSlaPlan(id: string): Promise<SlaPlanDef | null> {
  await ensureSeeded();
  const [r] = await db.select().from(slaPlans).where(eq(slaPlans.id, id));
  return r ? toPlan(r) : null;
}
/** Creates an SLA plan. */
export async function createSlaPlan(input: { name: string; responseMinutes?: number | null; resolutionMinutes?: number | null; businessHoursId?: string | null }): Promise<SlaPlanDef> {
  await ensureSeeded();
  const [r] = await db.insert(slaPlans).values({
    name: input.name.trim(),
    responseMinutes: input.responseMinutes ?? null,
    resolutionMinutes: input.resolutionMinutes ?? null,
    businessHoursId: input.businessHoursId ?? null,
  }).returning();
  return toPlan(r);
}
/** Patches an SLA plan (no-op patch returns it unchanged). */
export async function updateSlaPlan(id: string, patch: { name?: string; responseMinutes?: number | null; resolutionMinutes?: number | null; businessHoursId?: string | null }): Promise<SlaPlanDef | null> {
  await ensureSeeded();
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name.trim();
  if (patch.responseMinutes !== undefined) set.responseMinutes = patch.responseMinutes;
  if (patch.resolutionMinutes !== undefined) set.resolutionMinutes = patch.resolutionMinutes;
  if (patch.businessHoursId !== undefined) set.businessHoursId = patch.businessHoursId;
  if (Object.keys(set).length === 0) return getSlaPlan(id);
  const [r] = await db.update(slaPlans).set(set).where(eq(slaPlans.id, id)).returning();
  return r ? toPlan(r) : null;
}
/** Permanently removes an SLA plan. */
export async function deleteSlaPlan(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  await db.delete(slaPlans).where(eq(slaPlans.id, id));
  return { ok: true };
}

/* ── due-date computation ── */

/** Wall-clock offset (ms) between UTC and a timezone at a given instant. */
function tzOffset(at: Date, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const m: Record<string, string> = {};
  for (const p of dtf.formatToParts(at)) m[p.type] = p.value;
  const asUTC = Date.UTC(+m.year, +m.month - 1, +m.day, +m.hour === 24 ? 0 : +m.hour, +m.minute, +m.second);
  return asUTC - at.getTime();
}

/** Builds a UTC Date from a wall-clock time in a timezone. */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const off = tzOffset(new Date(guess), tz);
  return new Date(guess - off);
}

/** The wall-clock calendar date + weekday of an instant in a timezone. */
function zonedParts(at: Date, tz: string): { y: number; mo: number; d: number; day: DayKey } {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' });
  const m: Record<string, string> = {};
  for (const p of dtf.formatToParts(at)) m[p.type] = p.value;
  const map: Record<string, DayKey> = { Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat', Sun: 'sun' };
  return { y: +m.year, mo: +m.month, d: +m.day, day: map[m.weekday] };
}

function parseHM(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + (m || 0);
}

/**
 * Adds `minutes` of working time to `start`, honoring a weekly schedule and
 * holidays in `tz`. An empty schedule means 24/7 (calendar time). Returns the
 * due instant as an ISO string.
 */
export function addWorkingMinutes(start: Date, minutes: number, schedule: WeekSchedule, holidays: string[], tz: string): string {
  const hasWindows = Object.values(schedule).some((w) => w && w.length);
  if (!hasWindows) return new Date(start.getTime() + minutes * 60_000).toISOString();

  const holidaySet = new Set(holidays);
  let remaining = minutes;
  let cursor = start;

  for (let guard = 0; guard < 800 && remaining > 0; guard++) {
    const { y, mo, d, day } = zonedParts(cursor, tz);
    const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const windows = holidaySet.has(iso) ? [] : (schedule[day] ?? []);
    for (const [open, close] of windows) {
      const wStart = zonedToUtc(y, mo, d, Math.floor(parseHM(open) / 60), parseHM(open) % 60, tz);
      const closeMin = parseHM(close);
      const wEnd = closeMin >= 1440
        ? zonedToUtc(y, mo, d + 1, 0, 0, tz)
        : zonedToUtc(y, mo, d, Math.floor(closeMin / 60), closeMin % 60, tz);
      // Skip a malformed window (close ≤ open). Otherwise `avail` goes negative
      // and `remaining -= avail` GROWS the remaining time, pushing the due date
      // ~800 days out and silently disabling overdue detection. (audit B1)
      if (wEnd <= wStart) continue;
      if (cursor >= wEnd) continue;
      const effStart = cursor > wStart ? cursor : wStart;
      const avail = (wEnd.getTime() - effStart.getTime()) / 60_000;
      if (avail >= remaining) return new Date(effStart.getTime() + remaining * 60_000).toISOString();
      remaining -= avail;
    }
    // Move cursor to the start of the next day in tz.
    cursor = zonedToUtc(y, mo, d + 1, 0, 0, tz);
  }
  return cursor.toISOString();
}

/** Computes a ticket's due date from a plan (resolution target) or null. */
export async function dueDateForPlan(planId: string | null, startIso: string, tz: string): Promise<string | null> {
  if (!planId) return null;
  const plan = await getSlaPlan(planId);
  if (!plan || plan.resolutionMinutes == null) return null;
  const bh = plan.businessHoursId ? await getBusinessHours(plan.businessHoursId) : null;
  return addWorkingMinutes(new Date(startIso), plan.resolutionMinutes, bh?.schedule ?? {}, bh?.holidays ?? [], tz);
}

/** Computes a ticket's first-response target from a plan (responseMinutes), honoring
 *  the plan's business hours, or null when the plan sets no response target. */
export async function responseDueForPlan(planId: string | null, startIso: string, tz: string): Promise<string | null> {
  if (!planId) return null;
  const plan = await getSlaPlan(planId);
  if (!plan || plan.responseMinutes == null) return null;
  const bh = plan.businessHoursId ? await getBusinessHours(plan.businessHoursId) : null;
  return addWorkingMinutes(new Date(startIso), plan.responseMinutes, bh?.schedule ?? {}, bh?.holidays ?? [], tz);
}
