'use client';

/**
 * StatusPriorityScreens — admin editors for the configurable ticket taxonomies:
 * statuses, priorities, and channels. Statuses and priorities share the generic
 * `Editor` (color, inline rename, reorder, default, and — for statuses — an
 * "open state" flag); channels have their own enable/disable editor. Each change
 * refreshes the shared system-settings cache so the rest of the app picks up
 * the new taxonomy.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useSystemSettings } from '@/lib/settings/client';

interface Item {
  id: string;
  key: string;
  label: string;
  color: string;
  isOpenState?: boolean;
  isDefault: boolean;
  enabled?: boolean;
  position: number;
}

/**
 * Shared CRUD editor for status/priority taxonomies. `kind` selects labels and
 * the radio-group name; `endpoint` is the REST collection; `hasOpenState`
 * enables the status-only "counts as open" toggle.
 */
function Editor({
  kind,
  endpoint,
  hasOpenState,
}: {
  kind: 'status' | 'priority';
  endpoint: string;
  hasOpenState: boolean;
}) {
  const t = useTranslations('statusPriority');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { refresh } = useSystemSettings();
  const [items, setItems] = useState<Item[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState('#1f8376');
  const [busy, setBusy] = useState(false);

  const listKey = kind === 'status' ? 'statuses' : 'priorities';

  async function load() {
    const res = await fetch(`/api/${endpoint}`, { cache: 'no-store' });
    if (res.ok) setItems((await res.json())[listKey] as Item[]);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/${endpoint}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load();
    await refresh();
  }

  async function add() {
    if (!newLabel.trim()) return;
    setBusy(true);
    const body: Record<string, unknown> = { label: newLabel.trim(), color: newColor };
    if (hasOpenState) body.isOpenState = true;
    const res = await fetch(`/api/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setBusy(false);
    if (res.ok) { setNewLabel(''); await load(); await refresh(); toast(t('added'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }

  async function remove(it: Item) {
    const ok = await confirm({ title: kind === 'status' ? t('deleteStatus') : t('deletePriority'), message: t('deleteConfirm', { label: it.label }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/${endpoint}/${it.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); await refresh(); toast(t('deleted'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotDelete'), 'error');
  }

  // Reorder by swapping position values with the adjacent item in sort order.
  async function move(it: Item, dir: -1 | 1) {
    const sorted = [...items].sort((a, b) => a.position - b.position);
    const idx = sorted.findIndex((x) => x.id === it.id);
    const swap = sorted[idx + dir];
    if (!swap) return;
    await patch(it.id, { position: swap.position });
    await patch(swap.id, { position: it.position });
  }

  return (
    <div className="settings-section">
      <div className="rules-list">
        {items.map((it, i) => (
          <div className="active-rule" key={it.id}>
            <div className="active-rule__top">
              <span className="active-rule__dept">
                <input type="color" value={it.color} onChange={(e) => patch(it.id, { color: e.target.value })} style={{ width: 26, height: 22, padding: 0, border: 'none', background: 'none' }} title={t('color')} />
                <input className="tv-input" defaultValue={it.label} onBlur={(e) => e.target.value.trim() && e.target.value !== it.label && patch(it.id, { label: e.target.value.trim() })} style={{ maxWidth: 200 }} />
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconButton label={t('moveUp')} size="sm" onClick={() => move(it, -1)} disabled={i === 0}><Icon n="chevron-up" size={15} /></IconButton>
                <IconButton label={t('moveDown')} size="sm" onClick={() => move(it, 1)} disabled={i === items.length - 1}><Icon n="chevron-down" size={15} /></IconButton>
                <IconButton label={t('delete')} size="sm" onClick={() => remove(it)}><Icon n="trash-2" size={15} /></IconButton>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
              <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="radio" name={`${kind}-default`} checked={it.isDefault} onChange={() => patch(it.id, { isDefault: true })} /> {t('defaultForNewTickets')}
              </label>
              {hasOpenState && (
                <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <input type="checkbox" checked={it.isOpenState} onChange={(e) => patch(it.id, { isOpenState: e.target.checked })} /> {t('countsAsOpen')}
                </label>
              )}
              <span className="settings-hint" style={{ margin: 0 }}>{t('keyLabel', { key: it.key })}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
        <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} style={{ width: 36, height: 36, padding: 0, border: 'none', background: 'none' }} title={t('color')} />
        <div style={{ flex: 1, maxWidth: 240 }}>
          <Input label={kind === 'status' ? t('newStatus') : t('newPriority')} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder={kind === 'status' ? t('statusPlaceholder') : t('priorityPlaceholder')} />
        </div>
        <Button variant="primary" onClick={add} loading={busy} disabled={!newLabel.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
      </div>
    </div>
  );
}

/** Ticket statuses admin screen (wraps the shared Editor with open-state support). */
export function StatusesScreen() {
  const t = useTranslations('statusPriority');
  return (
    <div className="settings-screen" style={{ maxWidth: 680 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('statusesTitle')}</h2>
        <p className="settings-hint">{t('statusesDesc')}</p>
      </div>
      <Editor kind="status" endpoint="statuses" hasOpenState />
    </div>
  );
}

/**
 * Channels admin screen — list/add/rename/delete intake channels with an
 * enable toggle. Self-contained (no shared Editor) since channels lack color,
 * ordering, default, and open-state.
 */
export function ChannelsScreen() {
  const t = useTranslations('statusPriority');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { refresh } = useSystemSettings();
  const [items, setItems] = useState<Item[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch('/api/channels', { cache: 'no-store' });
    if (res.ok) setItems((await res.json()).channels as Item[]);
  }
  useEffect(() => { load(); }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/channels/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load(); await refresh();
  }
  async function add() {
    if (!newLabel.trim()) return;
    setBusy(true);
    const res = await fetch('/api/channels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label: newLabel.trim() }) });
    setBusy(false);
    if (res.ok) { setNewLabel(''); await load(); await refresh(); toast(t('added'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }
  async function remove(it: Item) {
    const ok = await confirm({ title: t('deleteChannel'), message: t('deleteConfirm', { label: it.label }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/channels/${it.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); await refresh(); toast(t('deleted'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotDelete'), 'error');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 600 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('channelsTitle')}</h2>
        <p className="settings-hint">{t('channelsDesc')}</p>
      </div>
      <div className="settings-section">
        <div className="rules-list">
          {items.map((it) => (
            <div className="active-rule" key={it.id} style={it.enabled ? undefined : { opacity: 0.6 }}>
              <div className="active-rule__top">
                <input className="tv-input" defaultValue={it.label} onBlur={(e) => e.target.value.trim() && e.target.value !== it.label && patch(it.id, { label: e.target.value.trim() })} style={{ maxWidth: 220 }} />
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button role="switch" aria-checked={it.enabled} className={'switch switch--sm' + (it.enabled ? ' switch--on' : '')} onClick={() => patch(it.id, { enabled: !it.enabled })}><span className="switch__knob" /></button>
                  <IconButton label={t('delete')} size="sm" onClick={() => remove(it)}><Icon n="trash-2" size={15} /></IconButton>
                </span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
          <div style={{ flex: 1, maxWidth: 240 }}>
            <Input label={t('newChannel')} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder={t('channelPlaceholder')} />
          </div>
          <Button variant="primary" onClick={add} loading={busy} disabled={!newLabel.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
        </div>
      </div>
    </div>
  );
}

/** Ticket priorities admin screen (wraps the shared Editor, no open-state). */
export function PrioritiesScreen() {
  const t = useTranslations('statusPriority');
  return (
    <div className="settings-screen" style={{ maxWidth: 680 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('prioritiesTitle')}</h2>
        <p className="settings-hint">{t('prioritiesDesc')}</p>
      </div>
      <Editor kind="priority" endpoint="priorities" hasOpenState={false} />
    </div>
  );
}
