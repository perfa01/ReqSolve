'use client';

/**
 * Admin screen for managing help topics — the categories requesters pick on a
 * ticket. Each topic can be renamed, toggled active/inactive, and configured to
 * route to a team and apply a default priority. Supports add and delete.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useSession } from '@/lib/session';
import { useSystemSettings } from '@/lib/settings/client';

/** A help topic with its routing target and default priority. */
interface Topic { id: string; name: string; departmentId: string | null; defaultPriority: string; isActive: boolean; position: number }

/** CRUD list for help topics with inline rename, routing, and priority config. */
export function HelpTopicsScreen() {
  const t = useTranslations('helpTopics');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { departments } = useSession();
  const { priorities } = useSystemSettings();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [newName, setNewName] = useState('');

  async function load() {
    const res = await fetch('/api/help-topics', { cache: 'no-store' });
    if (res.ok) setTopics((await res.json()).topics);
  }
  useEffect(() => { load(); }, []);

  // Single-field updates (name/active/routing/priority) re-fetch the list to stay in sync.
  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/help-topics/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load();
  }
  async function add() {
    if (!newName.trim()) return;
    const res = await fetch('/api/help-topics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newName.trim() }) });
    if (res.ok) { setNewName(''); await load(); toast(t('topicAdded'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }
  async function remove(topic: Topic) {
    if (!(await confirm({ title: t('deleteTitle'), message: t('deleteConfirm', { name: topic.name }), confirmLabel: t('delete'), danger: true }))) return;
    const res = await fetch(`/api/help-topics/${topic.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); toast(t('deleted'), 'success'); }
    else toast(t('couldNotDelete'), 'error');
  }

  // Prepend a "no routing" sentinel ('') so a topic can opt out of team routing.
  const deptOptions = [{ value: '', label: t('noRouting') }, ...departments.map((d) => ({ value: d.id, label: d.name }))];
  const prioOptions = priorities.map((p) => ({ value: p.key, label: p.label }));

  return (
    <div className="settings-screen" style={{ maxWidth: 720 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('intro')}</p>
      </div>

      <div className="settings-section">
        <div className="rules-list">
          {topics.map((topic) => (
            <div className="active-rule" key={topic.id} style={topic.isActive ? undefined : { opacity: 0.6 }}>
              <div className="active-rule__top">
                <input className="tv-input" defaultValue={topic.name} onBlur={(e) => e.target.value.trim() && e.target.value !== topic.name && patch(topic.id, { name: e.target.value.trim() })} style={{ maxWidth: 220 }} />
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button role="switch" aria-checked={topic.isActive} className={'switch switch--sm' + (topic.isActive ? ' switch--on' : '')} onClick={() => patch(topic.id, { isActive: !topic.isActive })}><span className="switch__knob" /></button>
                  <IconButton label={t('delete')} size="sm" onClick={() => remove(topic)}><Icon n="trash-2" size={15} /></IconButton>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 200 }}>
                  <Select label={t('routeToTeam')} value={topic.departmentId ?? ''} onChange={(e) => patch(topic.id, { departmentId: e.target.value || null })} options={deptOptions} />
                </div>
                <div style={{ minWidth: 160 }}>
                  <Select label={t('defaultPriority')} value={topic.defaultPriority} onChange={(e) => patch(topic.id, { defaultPriority: e.target.value })} options={prioOptions} />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
          <div style={{ flex: 1, maxWidth: 240 }}><Input label={t('newTopic')} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('newTopicPlaceholder')} /></div>
          <Button variant="primary" onClick={add} disabled={!newName.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
        </div>
      </div>
    </div>
  );
}
