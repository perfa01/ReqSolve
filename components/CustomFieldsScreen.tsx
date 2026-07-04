'use client';

/**
 * Admin screen for defining ticket custom fields. Each field is edited inline
 * (label, type, options, required, show-on-form, active toggle) with changes
 * persisted immediately via PATCH; new fields are added at the bottom and the
 * list is reloaded after every mutation.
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

interface Field { id: string; key: string; label: string; type: string; options: string[]; required: boolean; showOnForm: boolean; isActive: boolean; position: number }

/** Admin screen to create and inline-edit ticket custom-field definitions. */
export function CustomFieldsScreen() {
  const t = useTranslations('customFields');
  const { toast } = useToast();
  const confirm = useConfirm();
  const [fields, setFields] = useState<Field[]>([]);
  const [newLabel, setNewLabel] = useState('');

  const TYPE_OPTIONS = [
    { value: 'text', label: t('typeText') }, { value: 'textarea', label: t('typeLongText') }, { value: 'number', label: t('typeNumber') },
    { value: 'select', label: t('typeDropdown') }, { value: 'checkbox', label: t('typeCheckbox') },
  ];

  async function load() {
    const res = await fetch('/api/custom-fields', { cache: 'no-store' });
    if (res.ok) setFields((await res.json()).fields);
  }
  // Load on mount; every mutation (patch/add/remove) re-calls load() to resync.
  useEffect(() => { load(); }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/custom-fields/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load();
  }
  async function add() {
    if (!newLabel.trim()) return;
    const res = await fetch('/api/custom-fields', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label: newLabel.trim() }) });
    if (res.ok) { setNewLabel(''); await load(); toast(t('fieldAdded'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }
  async function remove(f: Field) {
    if (!(await confirm({ title: t('deleteField'), message: t('deleteConfirm', { label: f.label }), confirmLabel: t('delete'), danger: true }))) return;
    const res = await fetch(`/api/custom-fields/${f.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); toast(t('deleted'), 'success'); }
    else toast(t('couldNotDelete'), 'error');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 760 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('description')}</p>
      </div>

      <div className="settings-section">
        <div className="rules-list">
          {fields.map((f) => (
            <div className="active-rule" key={f.id} style={f.isActive ? undefined : { opacity: 0.6 }}>
              <div className="active-rule__top">
                <input className="tv-input" defaultValue={f.label} onBlur={(e) => e.target.value.trim() && e.target.value !== f.label && patch(f.id, { label: e.target.value.trim() })} style={{ maxWidth: 220 }} />
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button role="switch" aria-checked={f.isActive} className={'switch switch--sm' + (f.isActive ? ' switch--on' : '')} onClick={() => patch(f.id, { isActive: !f.isActive })}><span className="switch__knob" /></button>
                  <IconButton label={t('delete')} size="sm" onClick={() => remove(f)}><Icon n="trash-2" size={15} /></IconButton>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ minWidth: 150 }}>
                  <Select label={t('typeLabel')} value={f.type} onChange={(e) => patch(f.id, { type: e.target.value })} options={TYPE_OPTIONS} />
                </div>
                {f.type === 'select' && (
                  <div style={{ minWidth: 240, flex: 1 }}>
                    <Input label={t('optionsLabel')} defaultValue={f.options.join(', ')} onBlur={(e) => patch(f.id, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
                  </div>
                )}
                <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <input type="checkbox" checked={f.required} onChange={(e) => patch(f.id, { required: e.target.checked })} /> {t('required')}
                </label>
                <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                  <input type="checkbox" checked={f.showOnForm} onChange={(e) => patch(f.id, { showOnForm: e.target.checked })} /> {t('showOnForm')}
                </label>
                <span className="settings-hint" style={{ margin: 0 }}>{t('keyLabel', { key: f.key })}</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
          <div style={{ flex: 1, maxWidth: 240 }}><Input label={t('newField')} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder={t('fieldPlaceholder')} /></div>
          <Button variant="primary" onClick={add} disabled={!newLabel.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
        </div>
      </div>
    </div>
  );
}
