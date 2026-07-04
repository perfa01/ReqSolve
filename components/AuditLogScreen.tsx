'use client';

/**
 * AuditLogScreen — admin view of the system audit trail.
 *
 * Paginated, searchable table of audit entries from /api/audit, filterable by
 * event kind. Search is debounced to Enter/button; kind and page changes refetch
 * automatically. Event-kind labels fall back to the raw key when untranslated.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { timelineStamp } from '@/lib/time';

/** One audit-trail row as returned by /api/audit. */
interface Entry { id: string; ticketId: string; ticketSubject: string | null; kind: string; actorName: string; body: string; at: string }

const PAGE = 50;

/** Paginated, filterable audit-log table; see file header. */
export function AuditLogScreen() {
  const t = useTranslations('audit');
  const kindLabel = (k: string) => (t.has(`kind.${k}`) ? t(`kind.${k}`) : k);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [kinds, setKinds] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [offset, setOffset] = useState(0);

  // Build the query from the active filters and replace the current page of results.
  async function load() {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set('q', q.trim());
    if (kind) sp.set('kind', kind);
    sp.set('limit', String(PAGE));
    sp.set('offset', String(offset));
    const res = await fetch(`/api/audit?${sp}`, { cache: 'no-store' });
    if (res.ok) { const d = await res.json(); setEntries(d.entries); setTotal(d.total); setKinds(d.kinds); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [kind, offset]);

  return (
    <div className="settings-screen" style={{ maxWidth: 900 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('subtitle')}</p>
      </div>

      <div className="settings-section">
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <Input label={t('search')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { setOffset(0); load(); } }} placeholder={t('searchPlaceholder')} />
          </div>
          <div style={{ minWidth: 160 }}>
            <Select label={t('type')} value={kind} onChange={(e) => { setOffset(0); setKind(e.target.value); }} options={[{ value: '', label: t('allTypes') }, ...kinds.map((k) => ({ value: k, label: kindLabel(k) }))]} />
          </div>
          <Button variant="secondary" onClick={() => { setOffset(0); load(); }}>{t('search')}</Button>
        </div>

        <table className="qtable">
          <thead>
            <tr><th style={{ width: 150 }}>{t('when')}</th><th style={{ width: 90 }}>{t('type')}</th><th>{t('ticket')}</th><th>{t('actor')}</th><th>{t('detail')}</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td><span className="users__email">{timelineStamp(e.at)}</span></td>
                <td><Badge tone="neutral">{kindLabel(e.kind)}</Badge></td>
                <td><span className="q-id">{e.ticketId}</span></td>
                <td>{e.actorName}</td>
                <td><span className="users__email">{e.body}</span></td>
              </tr>
            ))}
            {entries.length === 0 && <tr><td colSpan={5}><span className="settings-hint">{t('noEvents')}</span></td></tr>}
          </tbody>
        </table>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <span className="settings-hint" style={{ margin: 0 }}>{t('eventsCount', { count: total })}</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <Button variant="ghost" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t('previous')}</Button>
            <Button variant="ghost" size="sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>{t('next')}</Button>
          </span>
        </div>
      </div>
    </div>
  );
}
