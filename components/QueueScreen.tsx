'use client';

/**
 * QueueScreen — the agent ticket list. Renders the queue as a table with
 * filter chips (all open / unassigned / urgent / waiting) and a CSV export.
 * When a search query is present it switches to server-side full-text +
 * semantic search; otherwise it filters the locally-loaded ticket store.
 * Can be scoped by a `routeFilter` (e.g. "Assigned to me", "Resolved").
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { PriorityTag } from '@/components/ui/PriorityTag';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { deptColor, deptName } from '@/lib/config';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useSystemSettings } from '@/lib/settings/client';
import { slaLabel } from '@/lib/time';
import { isModifiedClick, ticketHref } from '@/lib/links';
import type { Ticket } from '@/lib/types';

const FILTERS = ['allOpen', 'unassigned', 'urgent', 'waiting'] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_LABEL_KEY: Record<Filter, string> = {
  allOpen: 'filterAllOpen',
  unassigned: 'filterUnassigned',
  urgent: 'filterUrgent',
  waiting: 'filterWaiting',
};

// Maps a filter chip onto a ticket predicate; `isClosed` is configurable since
// closed statuses are admin-defined rather than hardcoded.
function matchFilter(r: Ticket, f: Filter, isClosed: (k: string) => boolean): boolean {
  if (f === 'allOpen') return !isClosed(r.status);
  if (f === 'unassigned') return !r.assigneeId;
  if (f === 'urgent') return r.priority === 'urgent' || r.priority === 'high';
  if (f === 'waiting') return r.status === 'waiting';
  return true;
}

/** A saved inbox view (filters captured by the agent), as returned by /api/saved-views. */
interface SavedViewCfg { chip?: string; priority?: string; type?: string; status?: string }
interface SavedView { id: string; name: string; filters: SavedViewCfg }

// Whether a ticket matches a saved/active filter config (chip + refinements).
function matchView(r: Ticket, cfg: SavedViewCfg, isClosed: (k: string) => boolean): boolean {
  const chip = (cfg.chip ?? 'allOpen') as Filter;
  if ((FILTERS as readonly string[]).includes(chip) && !matchFilter(r, chip, isClosed)) return false;
  if (cfg.priority && r.priority !== cfg.priority) return false;
  if (cfg.type && r.type !== cfg.type) return false;
  if (cfg.status && r.status !== cfg.status) return false;
  return true;
}

interface QueueScreenProps {
  search: string;
  onOpen: (id: string) => void;
  routeFilter?: ((r: Ticket) => boolean) | null;
  emptyHint?: string;
  onNewRequest?: () => void;
}

export function QueueScreen({ search, onOpen, routeFilter, emptyHint, onNewRequest }: QueueScreenProps) {
  const t = useTranslations('queue');
  const ts = useTranslations('sla');
  const { tickets, ticketsLoaded, refreshTickets } = useStore();
  const { users, departments } = useSession();
  const { settings, statuses, priorities, isClosedStatus } = useSystemSettings();
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>('allOpen');
  // Bulk multi-select.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  // Bulk-merge: choose which of the selected tickets survives (the others fold into it).
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTargetSel, setMergeTargetSel] = useState('');
  // Saved views + ad-hoc refinements (priority / type) layered on the active chip.
  const [priorityFilter, setPriorityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [views, setViews] = useState<SavedView[]>([]);
  const [activeView, setActiveView] = useState<string | null>(null);
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');
  useEffect(() => {
    fetch('/api/saved-views', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setViews(d.views as SavedView[]))
      .catch(() => {});
  }, []);

  const userName = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const userAvatar = useMemo(() => new Map(users.map((u) => [u.id, u.avatar])), [users]);

  // Search runs SERVER-SIDE so it matches the whole ticket (subject + every
  // message + internal notes) AND finds semantically related tickets — not just
  // the loaded list by headline. Department isolation is enforced by the API.
  const query = search.trim();
  const [serverRows, setServerRows] = useState<Ticket[] | null>(null);
  const [searching, setSearching] = useState(false);
  const reqId = useRef(0);
  useEffect(() => {
    if (!query) { setServerRows(null); setSearching(false); return; }
    const mine = ++reqId.current;
    setSearching(true);
    const handle = setTimeout(() => {
      fetch(`/api/tickets?q=${encodeURIComponent(query)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { tickets: [] }))
        .then((d) => { if (reqId.current === mine) setServerRows((d.tickets as Ticket[]) ?? []); })
        .catch(() => { if (reqId.current === mine) setServerRows([]); })
        .finally(() => { if (reqId.current === mine) setSearching(false); });
    }, 300);
    return () => clearTimeout(handle);
  }, [query]);

  let rows: Ticket[];
  if (query) {
    // Server already ranked by relevance; keep the current view's scope (e.g. the
    // "Assigned to me" / "Resolved" route) but drop the open/unassigned chips.
    rows = (serverRows ?? []).filter((r) => (routeFilter ? routeFilter(r) : true));
  } else if (routeFilter) {
    rows = tickets.filter(routeFilter);
  } else {
    const cfg: SavedViewCfg = activeView
      ? (views.find((v) => v.id === activeView)?.filters ?? { chip: filter })
      : { chip: filter, priority: priorityFilter || undefined, type: typeFilter || undefined };
    rows = tickets.filter((r) => matchView(r, cfg, isClosedStatus));
  }

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  const selectChip = (f: Filter) => { setFilter(f); setActiveView(null); };

  async function submitSaveView() {
    const name = saveViewName.trim();
    if (!name) return;
    const filters: SavedViewCfg = { chip: filter, priority: priorityFilter || undefined, type: typeFilter || undefined };
    const res = await fetch('/api/saved-views', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, filters }) });
    if (res.ok) {
      const d = await res.json();
      setViews((v) => [...v, d.view as SavedView]);
      setActiveView(d.view.id);
      setSaveViewOpen(false);
    } else {
      toast((await res.json().catch(() => ({}))).error || t('saveViewFailed'), 'error');
    }
  }
  async function deleteView(id: string) {
    await fetch(`/api/saved-views/${id}`, { method: 'DELETE' }).catch(() => {});
    setViews((v) => v.filter((x) => x.id !== id));
    if (activeView === id) setActiveView(null);
  }

  async function bulkApply(action: string, value: string) {
    if (!selected.size || bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/tickets/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...selected], action, value }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        toast(t('bulkApplied', { applied: data.applied, skipped: data.skipped }), 'success');
        setSelected(new Set());
        await refreshTickets();
      } else {
        toast(data.error || t('bulkFailed'), 'error');
      }
    } catch {
      toast(t('bulkFailed'), 'error');
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="queue">
      {!routeFilter && (
        <div className="queue__toolbar">
          <div className="queue__filters">
            {FILTERS.map((f) => (
              <button
                key={f}
                className={'chip' + (!activeView && filter === f ? ' chip--active' : '')}
                onClick={() => selectChip(f)}
              >
                {t(FILTER_LABEL_KEY[f])}
              </button>
            ))}
            <select className="queue__refine" value={activeView ? '' : priorityFilter} aria-label={t('colPriority')} onChange={(e) => { setPriorityFilter(e.target.value); setActiveView(null); }}>
              <option value="">{t('anyPriority')}</option>
              {priorities.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
            <select className="queue__refine" value={activeView ? '' : typeFilter} aria-label={t('typeAntrag')} onChange={(e) => { setTypeFilter(e.target.value); setActiveView(null); }}>
              <option value="">{t('anyType')}</option>
              <option value="ticket">{t('typeTicket')}</option>
              <option value="antrag">{t('typeAntrag')}</option>
            </select>
            {views.map((v) => (
              <span key={v.id} className={'chip chip--view' + (activeView === v.id ? ' chip--active' : '')}>
                <button className="chip__view-label" onClick={() => setActiveView(v.id)}>{v.name}</button>
                <button className="chip__view-x" title={t('deleteView')} onClick={() => deleteView(v.id)}><Icon n="x" size={11} /></button>
              </span>
            ))}
            <button className="chip" onClick={() => { setSaveViewName(''); setSaveViewOpen(true); }} title={t('saveViewTitle')}>
              <Icon n="plus" size={13} /> {t('saveView')}
            </button>
          </div>
          <span className="queue__count">
            {t('requests', { count: rows.length })}
          </span>
          <a className="chip" href="/api/tickets/export" title={t('exportTitle')}>
            <Icon n="download" size={15} /> {t('exportCsv')}
          </a>
        </div>
      )}

      {selected.size > 0 && (
        <div className="bulk-bar">
          <span className="bulk-bar__count">{t('bulkSelected', { count: selected.size })}</span>
          <Select
            value=""
            aria-label={t('colAssignee')}
            onChange={(e) => bulkApply('assignee', e.target.value === '__unassign__' ? '' : e.target.value)}
            options={[{ value: '', label: t('bulkAssign') }, { value: '__unassign__', label: t('unassigned') }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
          />
          <Select
            value=""
            aria-label={t('colStatus')}
            onChange={(e) => e.target.value && bulkApply('status', e.target.value)}
            options={[{ value: '', label: t('bulkStatus') }, ...statuses.map((s) => ({ value: s.key, label: s.label }))]}
          />
          <Select
            value=""
            aria-label={t('colPriority')}
            onChange={(e) => e.target.value && bulkApply('priority', e.target.value)}
            options={[{ value: '', label: t('bulkPriority') }, ...priorities.map((p) => ({ value: p.key, label: p.label }))]}
          />
          <Select
            value=""
            aria-label={t('colTeam')}
            onChange={(e) => e.target.value && bulkApply('transfer', e.target.value)}
            options={[{ value: '', label: t('bulkTransfer') }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
          />
          {selected.size >= 2 && (
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<Icon n="git-branch" size={15} />}
              disabled={bulkBusy}
              onClick={() => { setMergeTargetSel([...selected][0] ?? ''); setMergeOpen(true); }}
            >
              {t('bulkMerge')}
            </Button>
          )}
          <button className="chip" onClick={() => setSelected(new Set())} disabled={bulkBusy}>{t('bulkClear')}</button>
        </div>
      )}

      {query && (searching || serverRows === null) ? (
        <p className="settings-hint" style={{ padding: '24px 4px' }}>{t('searching')}</p>
      ) : ticketsLoaded && rows.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon">
            <Icon n="inbox" size={26} />
          </span>
          <div className="empty-state__title">{search ? t('noMatching') : t('nothingYet')}</div>
          <p className="empty-state__text">
            {search
              ? t('searchHint')
              : emptyHint || t('emptyDefault')}
          </p>
          {!search && onNewRequest && (
            <button className="chip chip--active" onClick={onNewRequest}>
              <Icon n="plus" size={16} /> {t('newRequest')}
            </button>
          )}
        </div>
      ) : (
        <table className="qtable">
          <thead>
            <tr>
              <th style={{ width: 32 }}>
                <input type="checkbox" aria-label={t('bulkSelectAll')} checked={allSelected} onChange={toggleAll} />
              </th>
              <th>{t('colRequest')}</th>
              <th>{t('colRequester')}</th>
              <th>{t('colTeam')}</th>
              <th>{t('colPriority')}</th>
              <th>{t('colStatus')}</th>
              <th>{t('colAssignee')}</th>
              <th>{t('colSla')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const sla = slaLabel(r.createdAt, r.priority, r.status, r.dueAt, settings.sla.hours, Date.now(), isClosedStatus);
              const assignee = r.assigneeId ? userName.get(r.assigneeId) : null;
              return (
                <tr key={r.id} className={selected.has(r.id) ? 'qrow--selected' : undefined}>
                  <td className="qcheck" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={t('bulkSelectRow', { id: r.id })}
                      checked={selected.has(r.id)}
                      onChange={() => toggleSel(r.id)}
                    />
                  </td>
                  <td>
                    {/* A real link covering the whole row (stretched via ::after), so
                        middle-click / Cmd-click / right-click "open in new tab" and the
                        URL preview all work natively; a plain left-click opens in place. */}
                    <a
                      className="q-rowlink"
                      href={ticketHref(r.id)}
                      aria-label={`${r.id} — ${r.subject}`}
                      onClick={(e) => {
                        if (isModifiedClick(e)) return; // let the browser open a new tab/window
                        e.preventDefault();
                        onOpen(r.id);
                      }}
                    >
                      <div className="q-subject">
                        <div className="q-subject__top">
                          {r.lockedBy && <Icon n="lock" size={12} />}
                          <span className="q-id">{r.id}</span>
                          {r.type === 'antrag' && <span className="q-type-tag">{t('typeAntrag')}</span>}
                          {(r.messageCount ?? 0) > 1 && (
                            <span className="q-msgcount" title={t('messageCount', { count: r.messageCount ?? 0 })}>
                              <Icon n="message-square-text" size={11} /> {r.messageCount}
                            </span>
                          )}
                        </div>
                        <span className="q-title">{r.subject}</span>
                        <span className="q-preview">{r.preview}</span>
                      </div>
                    </a>
                  </td>
                  <td>
                    <div className="q-requester">
                      <Avatar name={r.requesterName} size="sm" />
                      <span className="q-requester__name">{r.requesterName}</span>
                    </div>
                  </td>
                  <td>
                    {r.departmentId ? (
                      <span className="q-dept">
                        <span className="dept-dot" style={{ margin: 0, background: deptColor(departments, r.departmentId) }} />
                        {deptName(departments, r.departmentId)}
                      </span>
                    ) : (
                      <span className="q-requester__name" style={{ color: 'var(--text-subtle)' }}>
                        —
                      </span>
                    )}
                  </td>
                  <td>
                    <PriorityTag priority={r.priority} />
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>
                    {assignee ? (
                      <div className="q-requester">
                        <Avatar name={assignee} src={(r.assigneeId && userAvatar.get(r.assigneeId)) || undefined} size="sm" />
                        <span className="q-requester__name">{assignee.split(' ')[0]}</span>
                      </div>
                    ) : (
                      <span className="q-requester__name" style={{ color: 'var(--text-subtle)' }}>
                        {t('unassigned')}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={'q-sla' + (sla.soon ? ' q-sla--soon' : '')}>{ts(sla.key, sla.params)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <Modal
        open={saveViewOpen}
        title={t('saveViewTitle')}
        onClose={() => setSaveViewOpen(false)}
        width={420}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSaveViewOpen(false)}>{t('cancel')}</Button>
            <Button variant="primary" size="sm" onClick={submitSaveView} disabled={!saveViewName.trim()}>{t('saveView')}</Button>
          </>
        }
      >
        <Input
          label={t('saveViewNameLabel')}
          value={saveViewName}
          onChange={(e) => setSaveViewName(e.target.value)}
          autoFocus
          placeholder={t('saveViewPlaceholder')}
          onKeyDown={(e) => { if (e.key === 'Enter' && saveViewName.trim()) submitSaveView(); }}
        />
      </Modal>

      <Modal
        open={mergeOpen}
        title={t('bulkMergeTitle', { count: selected.size })}
        onClose={() => setMergeOpen(false)}
        width={460}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMergeOpen(false)}>{t('cancel')}</Button>
            <Button
              variant="primary"
              size="sm"
              loading={bulkBusy}
              disabled={bulkBusy || !mergeTargetSel}
              onClick={async () => { setMergeOpen(false); await bulkApply('merge', mergeTargetSel); }}
            >
              {t('bulkMerge')}
            </Button>
          </>
        }
      >
        <Select
          label={t('bulkMergeKeep')}
          value={mergeTargetSel}
          onChange={(e) => setMergeTargetSel(e.target.value)}
          options={[...selected].map((id) => {
            const tk = tickets.find((x) => x.id === id);
            return { value: id, label: tk ? `${id} · ${tk.subject}` : id };
          })}
        />
        <p className="settings-hint" style={{ marginTop: 10 }}>{t('bulkMergeHint', { count: Math.max(0, selected.size - 1) })}</p>
      </Modal>
    </div>
  );
}
