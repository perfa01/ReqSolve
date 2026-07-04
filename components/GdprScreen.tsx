'use client';

/**
 * GDPR / data-protection admin screen. Lets admins set the data-retention
 * period and, for a given requester, fulfil subject-access requests by
 * exporting their data or anonymizing (erasing) their personal info.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useSystemSettings } from '@/lib/settings/client';
import type { SystemSettings } from '@/lib/settings/shared';

/** Persist a partial system-settings update; throws the parsed error body on failure. */
async function patchSettings(patch: Partial<SystemSettings>) {
  const res = await fetch('/api/settings/system', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  if (!res.ok) throw await res.json().catch(() => ({}));
}

/** A requester returned by the directory search, the subject of a GDPR action. */
interface Match { id: string; name: string; email: string; org: string | null }

/** Retention settings + requester lookup with export/erase actions. */
export function GdprScreen() {
  const t = useTranslations('gdpr');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [days, setDays] = useState(settings.gdpr.retentionDays);
  const [q, setQ] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);

  async function saveRetention(v: number) {
    setDays(v);
    try { await patchSettings({ gdpr: { retentionDays: v } }); await refresh(); toast(t('toast.saved'), 'success'); }
    catch { toast(t('toast.couldNotSave'), 'error'); }
  }

  async function search() {
    // Require 2+ chars to avoid spamming the directory on every keystroke.
    if (q.trim().length < 2) { setMatches([]); return; }
    const res = await fetch(`/api/requesters?q=${encodeURIComponent(q.trim())}`, { cache: 'no-store' });
    if (res.ok) setMatches(((await res.json()).requesters as Match[]).slice(0, 10));
  }

  function exportData(m: Match) {
    window.open(`/api/requesters/${m.id}/export`, '_blank');
  }

  async function anonymize(m: Match) {
    // Irreversible erase — gate behind a danger confirm, then refresh the list.
    const ok = await confirm({ title: t('eraseTitle'), message: t('anonymizeConfirm', { name: m.name, email: m.email }), confirmLabel: t('anonymize'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/requesters/${m.id}/anonymize`, { method: 'POST' });
    if (res.ok) { const d = await res.json(); toast(t('toast.anonymized', { count: d.tickets }), 'success'); search(); }
    else toast(t('toast.couldNotAnonymize'), 'error');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 720 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('dataRetention')}</h2>
        <p className="settings-hint">{t('dataRetentionDesc')}</p>
        <div className="ai-feature" style={{ marginTop: 10 }}>
          <div className="ai-feature__body">
            <div className="ai-feature__title">{t('retentionPeriod')}</div>
            <div className="ai-feature__desc">{t('retentionPeriodDesc')}</div>
          </div>
          <Input type="number" value={days} onChange={(e) => setDays(Math.max(0, Number(e.target.value) || 0))} onBlur={() => saveRetention(days)} style={{ width: 90 }} />
        </div>
      </div>

      <div className="settings-section" style={{ borderBottom: 'none' }}>
        <h3 className="settings-section__subtitle">{t('subjectAccess')}</h3>
        <p className="settings-hint">{t('subjectAccessDesc')}</p>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginTop: 10 }}>
          <div style={{ flex: 1, maxWidth: 320 }}>
            <Input label={t('findRequester')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') search(); }} placeholder={t('findRequesterPlaceholder')} />
          </div>
          <Button variant="secondary" onClick={search}>{t('search')}</Button>
        </div>
        <div className="rules-list" style={{ marginTop: 12 }}>
          {matches.map((m) => (
            <div className="active-rule" key={m.id}>
              <div className="active-rule__top">
                <span><strong>{m.name}</strong> <span className="settings-hint" style={{ margin: 0 }}>· {m.email}{m.org ? ` · ${m.org}` : ''}</span></span>
                <span style={{ display: 'flex', gap: 8 }}>
                  <Button variant="ghost" size="sm" onClick={() => exportData(m)} leadingIcon={<Icon n="download" size={15} />}>{t('export')}</Button>
                  <Button variant="ghost" size="sm" onClick={() => anonymize(m)} leadingIcon={<Icon n="trash-2" size={15} />}>{t('erase')}</Button>
                </span>
              </div>
            </div>
          ))}
          {q.trim().length >= 2 && matches.length === 0 && <span className="settings-hint">{t('noMatches')}</span>}
        </div>
      </div>
    </div>
  );
}
