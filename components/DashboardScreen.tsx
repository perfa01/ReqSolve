'use client';

/**
 * DashboardScreen — "Soft": a friendly, modern card dashboard. Floating white
 * cards on the quiet page (borderless in light, hairline in dark), four stat
 * cards with tinted round icon chips, one wide trend card with a proper y-axis
 * and quiet sub-stats, a workload card, the numbered overdue triage list, and
 * ONE saturated moment: the teal Daily-brief card where the AI text writes
 * itself on page open. Presentation only: every figure is derived client-side
 * from the already department-scoped ticket store (no dashboard API, no
 * data-logic or isolation changes).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { PriorityTag } from '@/components/ui/PriorityTag';
import { deptColor, deptName } from '@/lib/config';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useSystemSettings } from '@/lib/settings/client';
import { slaLabel, firstResponseLabel } from '@/lib/time';
import { ticketHref, viewHref } from '@/lib/links';

const OVERDUE_SHOWN = 6;
const WEEK = 7 * 24 * 3600 * 1000;
const DAY = 24 * 3600 * 1000;

/** Smallest tidy axis top ≥ max (1/2/5 × 10ⁿ). */
function niceTop(max: number): number {
  if (max <= 0) return 0;
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  const n = max / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
/** Axis label without trailing noise: 10 → "10", 2.5 → "2.5". */
function fmtAxis(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
/** Compact, language-neutral duration: "45m" / "6h 12m" / "2d 3h". */
function fmtDur(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) { const mm = mins % 60; return mm ? `${h}h ${mm}m` : `${h}h`; }
  const d = Math.floor(h / 24); const hh = h % 24;
  return hh ? `${d}d ${hh}h` : `${d}d`;
}

export function DashboardScreen({ onNavigate }: { onNavigate?: (r: string) => void }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const { tickets } = useStore();
  const { user, departments, users } = useSession();
  const { settings, isClosedStatus, priorityMeta, priorities } = useSystemSettings();
  const [insights, setInsights] = useState<string | null>(null);
  const [insightsState, setInsightsState] = useState<'loading' | 'ready' | 'error' | 'off'>('loading');
  const insightsRan = useRef(false);

  const userName = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const userAvatar = useMemo(() => new Map(users.map((u) => [u.id, u.avatar])), [users]);

  const now = Date.now();
  const m = useMemo(() => {
    const open = tickets.filter((r) => !isClosedStatus(r.status));
    const overdue = open
      .filter((r) => slaLabel(r.createdAt, r.priority, r.status, r.dueAt, settings.sla.hours, now, isClosedStatus).key === 'overdue')
      .sort((a, b) => (a.dueAt ? Date.parse(a.dueAt) : 0) - (b.dueAt ? Date.parse(b.dueAt) : 0));
    const worstLate = overdue.reduce((mx, r) => Math.max(mx, r.dueAt ? now - Date.parse(r.dueAt) : 0), 0);
    const unassigned = open.filter((r) => !r.assigneeId).length;
    const dueSoon = open.filter((r) => {
      const s = slaLabel(r.createdAt, r.priority, r.status, r.dueAt, settings.sla.hours, now, isClosedStatus);
      return s.soon && s.key !== 'overdue';
    }).length;

    // Median resolution time over closed tickets currently loaded.
    const durations = tickets
      .filter((r) => isClosedStatus(r.status) && r.closedAt)
      .map((r) => Date.parse(r.closedAt as string) - Date.parse(r.createdAt))
      .filter((d) => d >= 0)
      .sort((a, b) => a - b);
    const medianMs = durations.length ? durations[Math.floor(durations.length / 2)] : null;

    // First-response SLA on-time rate (only tickets that carry a response target).
    let frTotal = 0, frMet = 0;
    for (const r of tickets) {
      const fr = firstResponseLabel(r.responseDueAt, r.firstResponseAt);
      if (fr) { frTotal++; if (fr.met) frMet++; }
    }
    const frPct = frTotal ? Math.round((frMet / frTotal) * 100) : null;

    // Week net-flow vs the prior week.
    const inWin = (iso: string | null, lo: number, hi: number) => iso ? (() => { const a = now - Date.parse(iso); return a >= lo && a < hi; })() : false;
    const createdWeek = tickets.filter((r) => inWin(r.createdAt, 0, WEEK)).length;
    const resolvedWeek = tickets.filter((r) => isClosedStatus(r.status) && inWin(r.closedAt, 0, WEEK)).length;
    const net = createdWeek - resolvedWeek;

    // Department workload.
    const byTeam = new Map<string | null, number>();
    for (const r of open) byTeam.set(r.departmentId, (byTeam.get(r.departmentId) ?? 0) + 1);
    const teams = [...byTeam.entries()].sort((a, b) => b[1] - a[1]);
    const maxTeam = teams.reduce((mx, [, n]) => Math.max(mx, n), 0);

    // Priority mix of open work.
    const prio = priorities
      .map((p) => ({ key: p.key, label: priorityMeta(p.key).label, color: priorityMeta(p.key).color, n: open.filter((r) => r.priority === p.key).length }))
      .filter((p) => p.n > 0);

    // Created vs resolved, last 6 months.
    const base = new Date(now);
    const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short' });
    const trend = Array.from({ length: 6 }, (_, i) => {
      const dt = new Date(base.getFullYear(), base.getMonth() - (5 - i), 1);
      return { key: dt.getFullYear() * 12 + dt.getMonth(), label: monthFmt.format(dt), a: 0, b: 0 };
    });
    const tIdx = new Map(trend.map((mm, i) => [mm.key, i]));
    for (const r of tickets) {
      const cd = new Date(r.createdAt);
      const ci = tIdx.get(cd.getFullYear() * 12 + cd.getMonth());
      if (ci !== undefined) trend[ci].a++;
      if (r.closedAt && isClosedStatus(r.status)) {
        const xd = new Date(r.closedAt);
        const xi = tIdx.get(xd.getFullYear() * 12 + xd.getMonth());
        if (xi !== undefined) trend[xi].b++;
      }
    }
    const trendTotal = trend.reduce((s, g) => s + g.a + g.b, 0);
    const trendTop = niceTop(Math.max(...trend.map((g) => Math.max(g.a, g.b))));
    const monthCount = trend[5].a;
    const momPct = trend[4].a > 0 ? Math.round(((trend[5].a - trend[4].a) / trend[4].a) * 100) : null;

    return {
      open, overdue, worstLate, unassigned, dueSoon, medianMs, frPct,
      createdWeek, resolvedWeek, net, teams, maxTeam, prio, openN: open.length,
      trend, trendTotal, trendTop, monthCount, momPct,
    };
  }, [tickets, isClosedStatus, settings.sla.hours, now, locale, priorities, priorityMeta]);

  // The daily brief writes itself when the page opens — no button. It is
  // generated once per calendar day and cached locally, keyed by user and
  // locale so a shared browser or a language switch never shows a stale brief.
  useEffect(() => {
    if (insightsRan.current) return;
    insightsRan.current = true;
    const today = new Date().toISOString().slice(0, 10);
    try {
      const raw = localStorage.getItem('trove-dash-insights');
      if (raw) {
        const c = JSON.parse(raw) as { u: string; d: string; l: string; s: string };
        if (typeof c.s === 'string' && c.u === user.id && c.d === today && c.l === locale) {
          setInsights(c.s);
          setInsightsState('ready');
          return;
        }
      }
    } catch { /* cache is best-effort */ }
    (async () => {
      try {
        const res = await fetch('/api/insights/weekly', { method: 'POST' });
        const data = await res.json();
        if (data.ok && data.summary) {
          setInsights(data.summary);
          setInsightsState('ready');
          try { localStorage.setItem('trove-dash-insights', JSON.stringify({ u: user.id, d: today, l: locale, s: data.summary })); } catch { /* ignore */ }
        } else {
          setInsightsState(data.reason === 'not_configured' ? 'off' : 'error');
        }
      } catch {
        setInsightsState('error');
      }
    })();
  }, [user.id, locale]);

  function overdueDur(ms: number): string {
    const min = Math.floor(ms / 60000);
    if (min < 60) return t('overdueMin', { n: Math.max(1, min) });
    const hrs = Math.floor(ms / 3600000);
    if (hrs < 24) return t('overdueHour', { n: hrs });
    return t('overdueDay', { n: Math.floor(ms / DAY) });
  }
  function severity(dueAt: string | null): 1 | 2 | 3 {
    if (!dueAt) return 1;
    const days = (now - Date.parse(dueAt)) / DAY;
    return days >= 3 ? 3 : days >= 1 ? 2 : 1;
  }
  function goQueue(e: React.MouseEvent) {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    onNavigate?.('queue');
  }

  const netSign = m.net > 0 ? '+' : m.net < 0 ? '−' : '±';

  return (
    <div className="dash">
      <header className="dash-masthead">
        <div>
          <h1 className="dash-greeting">{t('greeting', { name: user.name.split(' ')[0] })}</h1>
          <p className="dash-personal">
            {t.rich('personalLine', {
              open: m.open.length,
              overdue: m.overdue.length,
              o: (c) => <b className="dash-num">{c}</b>,
              d: (c) => <b className="dash-num">{c}</b>,
            })}
          </p>
        </div>
      </header>

      {/* Stat cards — tinted chips, whole card clickable. */}
      <div className="dash-stats">
        <a className="dash-card dash-stat" href={viewHref('queue')} onClick={goQueue}>
          <span className="dash-stat__icon dash-stat__icon--open"><Icon n="inbox" size={20} /></span>
          <span className="dash-stat__body">
            <div className="dash-stat__value">{m.open.length}</div>
            <div className="dash-stat__label">{t('stat.open')}</div>
          </span>
          <span className="dash-stat__go"><Icon n="chevron-right" size={16} /></span>
        </a>
        <a
          className="dash-card dash-stat"
          href={viewHref('overdue')}
          onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onNavigate?.('overdue'); }}
        >
          <span className="dash-stat__icon dash-stat__icon--overdue"><Icon n="clock" size={20} /></span>
          <span className="dash-stat__body">
            <div className={'dash-stat__value' + (m.overdue.length ? ' dash-stat__value--danger' : '')}>{m.overdue.length}</div>
            <div className="dash-stat__label">{t('stat.overdue')}</div>
          </span>
          <span className="dash-stat__go"><Icon n="chevron-right" size={16} /></span>
        </a>
        <a className="dash-card dash-stat" href={viewHref('queue')} onClick={goQueue}>
          <span className="dash-stat__icon dash-stat__icon--unassigned"><Icon n="user-round" size={20} /></span>
          <span className="dash-stat__body">
            <div className="dash-stat__value">{m.unassigned}</div>
            <div className="dash-stat__label">{t('stat.unassigned')}</div>
          </span>
          <span className="dash-stat__go"><Icon n="chevron-right" size={16} /></span>
        </a>
        <a className="dash-card dash-stat" href={viewHref('queue')} onClick={goQueue}>
          <span className="dash-stat__icon dash-stat__icon--soon"><Icon n="calendar" size={20} /></span>
          <span className="dash-stat__body">
            <div className="dash-stat__value">{m.dueSoon}</div>
            <div className="dash-stat__label">{t('dueSoon')}</div>
          </span>
          <span className="dash-stat__go"><Icon n="chevron-right" size={16} /></span>
        </a>
      </div>

      {/* Trend + workload. */}
      <div className="dash-cols">
        <section className="dash-card">
          <div className="dash-card__head">
            <h2 className="dash-card__title">{t('trendTitle')}</h2>
            <span className="dash-legend">
              <span className="dash-legend__item"><span className="dash-dot dash-dot--created" />{t('created')}</span>
              <span className="dash-legend__item"><span className="dash-dot dash-dot--resolved" />{t('resolved')}</span>
            </span>
          </div>
          {m.trendTotal === 0 ? (
            <div className="tchart__empty">{t('trendEmpty')}</div>
          ) : (
            <div className="tchart">
              <div className="tchart__y">
                <span>{fmtAxis(m.trendTop)}</span>
                <span>{fmtAxis(m.trendTop / 2)}</span>
                <span>0</span>
              </div>
              <div className="tchart__main">
                <div className="tchart__plot">
                  <div className="tchart__rows" aria-hidden="true"><span /><span /></div>
                  <div className="tchart__cols">
                    {m.trend.map((g) => (
                      <div key={g.key} className="tchart__col" title={`${g.label}: ${t('created')} ${g.a} · ${t('resolved')} ${g.b}`}>
                        <span className="tchart__bar tchart__bar--created" style={{ height: g.a ? `max(4px, ${(g.a / m.trendTop) * 100}%)` : 0 }} />
                        <span className="tchart__bar tchart__bar--resolved" style={{ height: g.b ? `max(4px, ${(g.b / m.trendTop) * 100}%)` : 0 }} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="tchart__labels">
                  {m.trend.map((g) => <span key={g.key} className="tchart__label">{g.label}</span>)}
                </div>
              </div>
            </div>
          )}
          <div className="dash-substats">
            <div className="dash-substat">
              <span className="dash-substat__k">{t('thisMonth')}</span>
              <span className="dash-substat__v">
                {m.monthCount}
                {m.momPct != null && <span className={' dash-mom dash-mom--' + (m.momPct >= 0 ? 'up' : 'down')}> {m.momPct >= 0 ? '▲' : '▼'} {Math.abs(m.momPct)}%</span>}
              </span>
            </div>
            <div className="dash-substat">
              <span className="dash-substat__k">{t('medianResolve')}</span>
              <span className="dash-substat__v">{m.medianMs != null ? fmtDur(m.medianMs) : '—'}</span>
            </div>
            <div className="dash-substat">
              <span className="dash-substat__k">{t('firstReply')}</span>
              <span className="dash-substat__v">{m.frPct != null ? `${m.frPct}%` : '—'}</span>
            </div>
          </div>
        </section>

        <section className="dash-card">
          <div className="dash-card__head"><h2 className="dash-card__title">{t('byTeam')}</h2></div>
          {m.teams.length === 0 ? (
            <p className="dash-hint">{t('noOpen')}</p>
          ) : (
            <div className="dash-teams">
              {m.teams.slice(0, 6).map(([dep, n]) => {
                const color = dep ? deptColor(departments, dep) : 'var(--text-subtle)';
                return (
                  <div key={dep ?? 'none'} className="dash-team">
                    <span className="dash-team__name">{dep ? deptName(departments, dep) : t('noTeam')}</span>
                    <span className="dash-bar" aria-hidden="true"><span className="dash-bar__fill" style={{ width: `${m.maxTeam ? (n / m.maxTeam) * 100 : 0}%`, background: color }} /></span>
                    <span className="dash-team__count">{n}</span>
                  </div>
                );
              })}
            </div>
          )}
          {m.openN > 0 && m.prio.length > 0 && (
            <div className="dash-mix">
              <span className="dash-mix__k">{t('priorityMix')}</span>
              <div className="dash-mix__bar" aria-hidden="true">
                {m.prio.map((p) => <span key={p.key} style={{ width: `${(p.n / m.openN) * 100}%`, background: p.color }} />)}
              </div>
              <ul className="dash-mix__legend">
                {m.prio.map((p) => (
                  <li key={p.key}><span className="dash-dot" style={{ background: p.color }} />{p.label} <b>{p.n}</b></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Triage + the one saturated card: the AI daily brief. */}
      <div className={'dash-cols' + (insightsState === 'off' ? ' dash-cols--solo' : '')}>
        <section className="dash-card" id="dash-triage">
          <div className="dash-card__head">
            <h2 className="dash-card__title">{t('triageTitle')}{m.overdue.length > 0 && <span className="dash-count">{m.overdue.length}</span>}</h2>
            {m.overdue.length > 0 && (
              <a
                className="dash-card__link"
                href={viewHref('overdue')}
                onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); onNavigate?.('overdue'); }}
              >{t('viewAll')}</a>
            )}
          </div>
          {m.overdue.length === 0 ? (
            <div className="dash-allclear">
              <span className="dash-allclear__icon"><Icon n="circle-check" size={22} /></span>
              <div>
                <div className="dash-allclear__title">{t('allClearTitle')}</div>
                <p className="dash-allclear__text">{t('allClearText')}</p>
              </div>
            </div>
          ) : (
            <>
              <ul className="dash-triage__list">
                {m.overdue.slice(0, OVERDUE_SHOWN).map((r) => {
                  const lateMs = r.dueAt ? now - Date.parse(r.dueAt) : 0;
                  const pct = m.worstLate ? Math.max(8, (lateMs / m.worstLate) * 100) : 8;
                  return (
                    <li key={r.id} className={`dash-trow dash-trow--sev${severity(r.dueAt)}`}>
                      <a href={ticketHref(r.id)} className="dash-trow__link">
                        <PriorityTag priority={r.priority} showLabel={false} />
                        <span className="dash-trow__body">
                          <span className="dash-trow__subject">{r.subject}</span>
                          <span className="dash-trow__meta">
                            <span className="dash-trow__id">{r.id}</span>
                            <span className="dash-trow__team">
                              <span className="dash-trow__dot" style={{ background: r.departmentId ? deptColor(departments, r.departmentId) : 'var(--text-subtle)' }} />
                              {r.departmentId ? deptName(departments, r.departmentId) : t('noTeam')}
                            </span>
                            {!r.assigneeId && <span className="dash-trow__unassigned">{t('stat.unassigned')}</span>}
                          </span>
                        </span>
                        <span className="dash-trow__gauge">
                          <span className="dash-trow__late">{overdueDur(lateMs)}</span>
                          <span className="dash-trow__track" aria-hidden="true"><span className="dash-trow__fill" style={{ width: `${pct}%` }} /></span>
                        </span>
                        {r.assigneeId ? (
                          <Avatar name={userName.get(r.assigneeId) ?? '?'} src={userAvatar.get(r.assigneeId) ?? undefined} size="xs" />
                        ) : (
                          <span className="dash-trow__ghost" title={t('stat.unassigned')} aria-label={t('stat.unassigned')}><Icon n="user-round" size={12} /></span>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
              {m.overdue.length > OVERDUE_SHOWN && <p className="dash-hint" style={{ marginTop: 8 }}>{t('overdueMore', { count: m.overdue.length - OVERDUE_SHOWN })}</p>}
            </>
          )}
        </section>

        {insightsState !== 'off' && (
          <section className="dash-ai">
            <span className="dash-ai__k"><Icon n="sparkles" size={13} /> {t('insightsTitle')}</span>
            <div className="dash-ai__net">{netSign}{Math.abs(m.net)}</div>
            <div className="dash-ai__inout">{t('weekFlow')} · {t('flowInOut', { in: m.createdWeek, out: m.resolvedWeek })}</div>
            {insightsState === 'loading' && (
              <div className="dash-ai__skel" role="status" aria-label={t('insightsLoading')}>
                <span /><span /><span />
              </div>
            )}
            {insightsState === 'ready' && insights && <div className="dash-ai__body">{insights}</div>}
            {insightsState === 'error' && <p className="dash-ai__err">{t('insightsFailed')}</p>}
            <p className="dash-ai__note">{t('insightsNote')}</p>
          </section>
        )}
      </div>
    </div>
  );
}
