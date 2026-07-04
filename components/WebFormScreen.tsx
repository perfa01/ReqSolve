'use client';

/**
 * WebFormScreen — admin settings for the public ticket-submission web form.
 * Toggles the form on/off (revealing its public /form URL) and edits its
 * title, intro, confirmation message, and help-topic visibility. Persists to
 * the `webform` slice of system settings.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { useSystemSettings } from '@/lib/settings/client';
import type { SystemSettings } from '@/lib/settings/shared';

// PATCH helper that throws the parsed error body on failure for toast handling.
async function patchSettings(patch: Partial<SystemSettings>) {
  const res = await fetch('/api/settings/system', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  if (!res.ok) throw await res.json().catch(() => ({}));
}

/** Public web-form configuration admin screen. */
export function WebFormScreen() {
  const t = useTranslations('webForm');
  const tc = useTranslations('common');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [w, setW] = useState(settings.webform);
  const [busy, setBusy] = useState(false);
  // Build the absolute public URL client-side; fall back to a relative path during SSR.
  const url = typeof window !== 'undefined' ? `${window.location.origin}/form` : '/form';

  async function save() {
    setBusy(true);
    try { await patchSettings({ webform: w }); await refresh(); toast(t('saved'), 'success'); }
    catch (e) { toast((e as { error?: string }).error || t('couldNotSave'), 'error'); }
    finally { setBusy(false); }
  }
  // Enable/disable persists immediately (optimistic, reverted on error), unlike
  // the text fields which are batched behind Save.
  async function toggle() {
    const next = { ...w, enabled: !w.enabled };
    setW(next);
    try { await patchSettings({ webform: next }); await refresh(); }
    catch { setW(w); toast(t('couldNotSave'), 'error'); }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('description')}</p>
        <div className="ai-feature" style={{ marginTop: 12 }}>
          <div className="ai-feature__body">
            <div className="ai-feature__title">{t('enableTitle')}</div>
            <div className="ai-feature__desc">{t('enableDesc')}</div>
          </div>
          <button role="switch" aria-checked={w.enabled} className={'switch' + (w.enabled ? ' switch--on' : '')} onClick={toggle}><span className="switch__knob" /></button>
        </div>
        {w.enabled && (
          <p className="settings-hint" style={{ marginTop: 8 }}>
            {t('publicLink')} <a href={url} target="_blank" rel="noreferrer"><code>{url}</code></a>
          </p>
        )}
      </div>

      <div className="settings-section" style={{ borderBottom: 'none' }}>
        <div className="form-grid">
          <Input label={t('fieldTitle')} value={w.title} onChange={(e) => setW({ ...w, title: e.target.value })} />
          <Textarea label={t('introText')} value={w.intro} onChange={(e) => setW({ ...w, intro: e.target.value })} rows={2} />
          <Textarea label={t('confirmationMessage')} value={w.confirmation} onChange={(e) => setW({ ...w, confirmation: e.target.value })} rows={2} hint={t('confirmationHint')} />
          <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <input type="checkbox" checked={w.showHelpTopic} onChange={(e) => setW({ ...w, showHelpTopic: e.target.checked })} /> {t('showHelpTopic')}
          </label>
          <div><Button variant="primary" onClick={save} loading={busy}>{tc('save')}</Button></div>
        </div>
      </div>
    </div>
  );
}
