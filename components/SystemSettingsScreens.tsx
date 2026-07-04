'use client';

/**
 * SystemSettingsScreens — the bundle of admin "System" setting panels:
 * General (instance branding/locale/logo), Tickets & SLA (targets, behavior
 * toggles, automation, escalation), Attachments, Security (auth/session), and
 * AI extras (similarity threshold, model override, embeddings, KB approval).
 * All panels persist through patchSettings() against /api/settings/system and
 * refresh the shared settings cache; AI extras additionally use /api/ai/*.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { TokenInput } from '@/components/ui/TokenInput';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useSystemSettings } from '@/lib/settings/client';
import type { SystemSettings } from '@/lib/settings/shared';

// Shared PATCH helper: resolves true on success, rejects with the parsed error
// body so callers can surface it via toast.
async function patchSettings(patch: Partial<SystemSettings>): Promise<boolean> {
  const res = await fetch('/api/settings/system', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return res.ok ? true : Promise.reject(await res.json().catch(() => ({})));
}

/** Reusable on/off switch used across the settings rows. */
function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={on} className={'switch' + (on ? ' switch--on' : '')} onClick={onToggle}>
      <span className="switch__knob" />
    </button>
  );
}

/** Title + description label paired with a control (typically a Toggle). */
function Row({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="ai-feature">
      <div className="ai-feature__body">
        <div className="ai-feature__title">{title}</div>
        <div className="ai-feature__desc">{desc}</div>
      </div>
      {children}
    </div>
  );
}

/* ── General / System ── */
/** Instance identity: name, ticket prefix, timezone/locale/date format, and logo. */
export function GeneralSettingsScreen() {
  const t = useTranslations('systemSettings');
  const tc = useTranslations('common');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [g, setG] = useState(settings.general);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await patchSettings({ general: g });
      await refresh();
      toast(t('toast.saved'), 'success');
    } catch (e) {
      toast((e as { error?: string }).error || t('toast.couldNotSave'), 'error');
    } finally {
      setBusy(false);
    }
  }

  // The logo is uploaded as a file and served from /api/settings/logo; settings
  // only stores the URL. Persist immediately so the sidebar updates right away.
  async function onLogo(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast(t('general.chooseImage'), 'error'); return; }
    if (file.size > 512 * 1024) { toast(t('general.logoTooLarge'), 'error'); return; }
    const body = new FormData();
    body.append('file', file);
    const res = await fetch('/api/settings/logo', { method: 'POST', body });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('general.couldNotSaveLogo'), 'error'); return; }
    await refresh();
    setG((cur) => ({ ...cur, logoUrl: `/api/settings/logo?v=${Date.now()}` }));
    toast(t('general.logoUpdated'), 'success');
  }
  async function clearLogo() {
    const res = await fetch('/api/settings/logo', { method: 'DELETE' });
    if (!res.ok) { toast(t('general.couldNotRemoveLogo'), 'error'); return; }
    await refresh();
    setG((cur) => ({ ...cur, logoUrl: '' }));
    toast(t('general.logoRemoved'), 'success');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('general.title')}</h2>
        <p className="settings-hint">{t('general.subtitle')}</p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <Input label={t('general.instanceName')} value={g.instanceName} onChange={(e) => setG({ ...g, instanceName: e.target.value })} />
          <div className="form-row">
            <Input label={t('general.ticketPrefix')} value={g.ticketPrefix} onChange={(e) => setG({ ...g, ticketPrefix: e.target.value.toUpperCase() })} hint={t('general.ticketPrefixHint')} />
            <Input label={t('general.timezone')} value={g.timezone} onChange={(e) => setG({ ...g, timezone: e.target.value })} placeholder={t('general.timezonePlaceholder')} />
          </div>
          <div className="form-row">
            <Select label={t('general.dateFormat')} value={g.dateFormat} onChange={(e) => setG({ ...g, dateFormat: e.target.value as typeof g.dateFormat })}
              options={[{ value: 'auto', label: t('general.dateFormatAuto') }, { value: 'dmy', label: t('general.dateFormatDmy') }, { value: 'mdy', label: t('general.dateFormatMdy') }, { value: 'iso', label: t('general.dateFormatIso') }]} />
            <Input label={t('general.localeField')} value={g.locale} onChange={(e) => setG({ ...g, locale: e.target.value })} placeholder={t('general.localePlaceholder')} />
          </div>
          <div className="tv-field">
            <label className="tv-field__label">{t('general.logo')}</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.logoUrl || '/reqsolve-mark.svg'} alt="" width={36} height={36} style={{ borderRadius: 8, objectFit: 'contain', background: 'var(--surface-sunken)' }} />
              <label className="tv-btn tv-btn--sm tv-btn--ghost" style={{ cursor: 'pointer' }}>
                {t('general.upload')}
                <input type="file" accept="image/*" hidden onChange={(e) => onLogo(e.target.files?.[0] ?? null)} />
              </label>
              {g.logoUrl && <Button variant="ghost" size="sm" onClick={clearLogo}>{t('general.remove')}</Button>}
            </div>
            <span className="tv-field__hint">{t('general.logoHint')}</span>
          </div>
          <div><Button variant="primary" onClick={save} loading={busy}>{tc('save')}</Button></div>
        </div>
      </div>
    </div>
  );
}

/* ── Tickets & SLA ── */
const PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;

/**
 * Tickets & SLA panel. SLA hours are batched behind an explicit Save; the
 * behavior/automation/escalation toggles persist optimistically on each change
 * and roll back their local state if the PATCH fails.
 */
export function TicketSettingsScreen() {
  const t = useTranslations('systemSettings');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [hours, setHours] = useState(settings.sla.hours);
  const [behavior, setBehavior] = useState(settings.behavior);
  const [automation, setAutomation] = useState(settings.automation);
  const [escalation, setEscalation] = useState(settings.escalation);
  const [busy, setBusy] = useState(false);

  const priorityLabels: Record<typeof PRIORITIES[number], string> = {
    urgent: t('tickets.priorityUrgent'),
    high: t('tickets.priorityHigh'),
    normal: t('tickets.priorityNormal'),
    low: t('tickets.priorityLow'),
  };

  // Optimistic toggle; revert to the pre-change value on failure (same pattern below).
  async function toggleEsc(key: keyof typeof escalation) {
    const next = { ...escalation, [key]: !escalation[key] };
    setEscalation(next);
    try { await patchSettings({ escalation: next }); await refresh(); }
    catch { setEscalation(escalation); toast(t('toast.couldNotSave'), 'error'); }
  }

  async function saveSla() {
    setBusy(true);
    try { await patchSettings({ sla: { hours } }); await refresh(); toast(t('tickets.slaSaved'), 'success'); }
    catch (e) { toast((e as { error?: string }).error || t('toast.couldNotSave'), 'error'); }
    finally { setBusy(false); }
  }

  async function toggle(key: keyof typeof behavior) {
    const next = { ...behavior, [key]: !behavior[key] };
    setBehavior(next);
    try { await patchSettings({ behavior: next }); await refresh(); }
    catch { setBehavior(behavior); toast(t('toast.couldNotSave'), 'error'); }
  }

  async function toggleAuto(key: 'requireResolveReason' | 'autoAck') {
    const next = { ...automation, [key]: !automation[key] };
    setAutomation(next);
    try { await patchSettings({ automation: next }); await refresh(); }
    catch { setAutomation(automation); toast(t('toast.couldNotSave'), 'error'); }
  }
  async function saveAutoClose(days: number) {
    const next = { ...automation, autoCloseDays: days };
    setAutomation(next);
    try { await patchSettings({ automation: next }); await refresh(); }
    catch { setAutomation(automation); toast(t('toast.couldNotSave'), 'error'); }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('tickets.slaTitle')}</h2>
        <p className="settings-hint">{t('tickets.slaSubtitle')}</p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <div className="form-row form-row--3">
            {PRIORITIES.map((p) => (
              <Input key={p} label={priorityLabels[p]} type="number" value={hours[p]} onChange={(e) => setHours({ ...hours, [p]: Math.max(1, Number(e.target.value) || 1) })} />
            ))}
          </div>
          <div><Button variant="primary" onClick={saveSla} loading={busy}>{t('tickets.saveSla')}</Button></div>
        </div>
      </div>

      <div className="settings-section">
        <h3 className="settings-section__subtitle">{t('tickets.behavior')}</h3>
        <Row title={t('tickets.followsTeamTitle')} desc={t('tickets.followsTeamDesc')}>
          <Toggle on={behavior.ticketFollowsAgentTeam} onToggle={() => toggle('ticketFollowsAgentTeam')} />
        </Row>
        <Row title={t('tickets.suppressSelfAssignTitle')} desc={t('tickets.suppressSelfAssignDesc')}>
          <Toggle on={behavior.suppressSelfAssignNotice} onToggle={() => toggle('suppressSelfAssignNotice')} />
        </Row>
        <Row title={t('tickets.stripQuotedTitle')} desc={t('tickets.stripQuotedDesc')}>
          <Toggle on={behavior.stripQuotedReplies} onToggle={() => toggle('stripQuotedReplies')} />
        </Row>
        <Row title={t('tickets.allowReopenTitle')} desc={t('tickets.allowReopenDesc')}>
          <Toggle on={behavior.allowReopen} onToggle={() => toggle('allowReopen')} />
        </Row>
      </div>

      <div className="settings-section">
        <h3 className="settings-section__subtitle">{t('tickets.automation')}</h3>
        <Row title={t('tickets.requireReasonTitle')} desc={t('tickets.requireReasonDesc')}>
          <Toggle on={automation.requireResolveReason} onToggle={() => toggleAuto('requireResolveReason')} />
        </Row>
        <Row title={t('tickets.autoAckTitle')} desc={t('tickets.autoAckDesc')}>
          <Toggle on={automation.autoAck} onToggle={() => toggleAuto('autoAck')} />
        </Row>
        <div className="ai-feature">
          <div className="ai-feature__body">
            <div className="ai-feature__title">{t('tickets.autoCloseTitle')}</div>
            <div className="ai-feature__desc">{t('tickets.autoCloseDesc')}</div>
          </div>
          <Input type="number" value={automation.autoCloseDays} onChange={(e) => saveAutoClose(Math.max(0, Number(e.target.value) || 0))} style={{ width: 80 }} />
        </div>
      </div>

      <div className="settings-section">
        <h3 className="settings-section__subtitle">{t('tickets.escalationTitle')}</h3>
        <Row title={t('tickets.enableEscalationTitle')} desc={t('tickets.enableEscalationDesc')}>
          <Toggle on={escalation.enabled} onToggle={() => toggleEsc('enabled')} />
        </Row>
        <Row title={t('tickets.raisePriorityTitle')} desc={t('tickets.raisePriorityDesc')}>
          <Toggle on={escalation.raisePriorityOnBreach} onToggle={() => toggleEsc('raisePriorityOnBreach')} />
        </Row>
        <Row title={t('tickets.notifyManagerTitle')} desc={t('tickets.notifyManagerDesc')}>
          <Toggle on={escalation.notifyManagerOnBreach} onToggle={() => toggleEsc('notifyManagerOnBreach')} />
        </Row>
      </div>
    </div>
  );
}

/* ── Attachments ── */
/** Upload limits: max size (MB) and a comma-separated blocked-extension list. */
// Common risky extensions offered as one-click quick-adds under the blocklist.
const COMMON_BLOCKED = ['exe', 'bat', 'cmd', 'com', 'scr', 'msi', 'js', 'vbs', 'jar', 'ps1', 'sh', 'dll'];

export function AttachmentSettingsScreen() {
  const t = useTranslations('systemSettings');
  const tc = useTranslations('common');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [maxMb, setMaxMb] = useState(settings.attachments.maxMb);
  const [blocked, setBlocked] = useState<string[]>(settings.attachments.blockedExtensions);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try { await patchSettings({ attachments: { maxMb, blockedExtensions: blocked } }); await refresh(); toast(t('toast.saved'), 'success'); }
    catch (e) { toast((e as { error?: string }).error || t('toast.couldNotSave'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('attachments.title')}</h2>
        <p className="settings-hint">{t('attachments.subtitle')}</p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <Input label={t('attachments.maxSize')} type="number" value={maxMb} onChange={(e) => setMaxMb(Math.max(1, Number(e.target.value) || 1))} />
          <div className="tv-field">
            <label className="tv-field__label">{t('attachments.blockedExtensions')}</label>
            <TokenInput
              values={blocked}
              onChange={setBlocked}
              placeholder={t('attachments.blockedExtensionsPlaceholder')}
              suggestions={COMMON_BLOCKED}
              // Store bare lowercase extensions (drop a leading dot), so "PDF"/".pdf"/"pdf" all match.
              normalize={(s) => s.trim().replace(/^\./, '').toLowerCase()}
              ariaLabel={t('attachments.blockedExtensions')}
            />
            <span className="tv-field__hint" style={{ display: 'block', marginTop: 6 }}>{t('attachments.blockedExtensionsHint')}</span>
          </div>
          <div><Button variant="primary" onClick={save} loading={busy}>{tc('save')}</Button></div>
        </div>
      </div>
    </div>
  );
}

/* ── Security ── */
/** Auth controls: session length and login-attempt rate limiting. */
export function SecuritySettingsScreen() {
  const t = useTranslations('systemSettings');
  const tc = useTranslations('common');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [a, setA] = useState(settings.auth);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try { await patchSettings({ auth: a }); await refresh(); toast(t('security.saved'), 'success'); }
    catch (e) { toast((e as { error?: string }).error || t('toast.couldNotSave'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('security.title')}</h2>
        <p className="settings-hint">{t('security.subtitle')}</p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <Input label={t('security.sessionLength')} type="number" value={a.sessionDays} onChange={(e) => setA({ ...a, sessionDays: Math.max(1, Number(e.target.value) || 1) })} hint={t('security.sessionLengthHint')} />
          <div className="form-row">
            <Input label={t('security.maxLoginAttempts')} type="number" value={a.loginAttempts} onChange={(e) => setA({ ...a, loginAttempts: Math.max(3, Number(e.target.value) || 3) })} />
            <Input label={t('security.perWindow')} type="number" value={a.loginWindowMinutes} onChange={(e) => setA({ ...a, loginWindowMinutes: Math.max(1, Number(e.target.value) || 1) })} />
          </div>
          <div><Button variant="primary" onClick={save} loading={busy}>{tc('save')}</Button></div>
        </div>
      </div>
    </div>
  );
}

/* ── AI extras (suggestions) ── */
/** Provider-side AI settings fetched separately from the core SystemSettings. */
interface AIExtrasState { modelOverride: string | null; embeddingsEnabled: boolean; kbApprovalRequired: boolean; kbExpiryDays: number }

/**
 * AI panel. Similarity threshold + match-percent live in SystemSettings, while
 * the "extras" (model override, embeddings, KB approval/expiry) come from
 * /api/ai/status and persist to /api/ai/settings; the extras block only renders
 * once that status load resolves.
 */
export function AiExtrasSettingsScreen() {
  const t = useTranslations('systemSettings');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [threshold, setThreshold] = useState(settings.ai.similarityThreshold);
  const [showMatch, setShowMatch] = useState(settings.ai.showMatchPercent);
  const [busy, setBusy] = useState(false);
  const [extras, setExtras] = useState<AIExtrasState | null>(null);
  const [model, setModel] = useState('');

  // Load provider extras on mount; absence leaves the extras block hidden.
  useEffect(() => {
    fetch('/api/ai/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.extras) { setExtras(d.extras); setModel(d.extras.modelOverride ?? ''); } })
      .catch(() => {});
  }, []);

  async function save(patch: Partial<SystemSettings['ai']>) {
    setBusy(true);
    try { await patchSettings({ ai: { similarityThreshold: threshold, showMatchPercent: showMatch, ...patch } }); await refresh(); toast(t('toast.saved'), 'success'); }
    catch (e) { toast((e as { error?: string }).error || t('toast.couldNotSave'), 'error'); }
    finally { setBusy(false); }
  }

  async function saveExtras(patch: Partial<AIExtrasState>) {
    if (!extras) return;
    const next = { ...extras, ...patch };
    setExtras(next);
    const res = await fetch('/api/ai/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: patch }) });
    if (!res.ok) { toast(t('toast.couldNotSave'), 'error'); return; }
    toast(t('toast.saved'), 'success');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section">
        <h2 className="settings-section__title">{t('ai.title')}</h2>
        <p className="settings-hint">{t('ai.subtitle')}</p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <Input label={t('ai.similarityThreshold', { value: threshold })} type="range" min={0} max={100} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} hint={t('ai.similarityThresholdHint')} />
          <div><Button variant="primary" onClick={() => save({})} loading={busy}>{t('ai.saveThreshold')}</Button></div>
        </div>
        <Row title={t('ai.showMatchTitle')} desc={t('ai.showMatchDesc')}>
          <Toggle on={showMatch} onToggle={() => { const v = !showMatch; setShowMatch(v); save({ showMatchPercent: v }); }} />
        </Row>
      </div>

      {extras && (
        <div className="settings-section" style={{ borderBottom: 'none' }}>
          <h3 className="settings-section__subtitle">{t('ai.modelKbTitle')}</h3>
          <div className="form-grid" style={{ marginTop: 8 }}>
            <Input label={t('ai.modelOverride')} value={model} onChange={(e) => setModel(e.target.value)} onBlur={() => saveExtras({ modelOverride: model.trim() || null })} placeholder={t('ai.modelOverridePlaceholder')} hint={t('ai.modelOverrideHint')} />
          </div>
          <Row title={t('ai.embeddingsTitle')} desc={t('ai.embeddingsDesc')}>
            <Toggle on={extras.embeddingsEnabled} onToggle={() => saveExtras({ embeddingsEnabled: !extras.embeddingsEnabled })} />
          </Row>
          <Row title={t('ai.kbApprovalTitle')} desc={t('ai.kbApprovalDesc')}>
            <Toggle on={extras.kbApprovalRequired} onToggle={() => saveExtras({ kbApprovalRequired: !extras.kbApprovalRequired })} />
          </Row>
          <div className="ai-feature">
            <div className="ai-feature__body">
              <div className="ai-feature__title">{t('ai.kbExpiryTitle')}</div>
              <div className="ai-feature__desc">{t('ai.kbExpiryDesc')}</div>
            </div>
            <Input type="number" value={extras.kbExpiryDays} onChange={(e) => setExtras({ ...extras, kbExpiryDays: Math.max(0, Number(e.target.value) || 0) })} onBlur={() => saveExtras({ kbExpiryDays: extras.kbExpiryDays })} style={{ width: 80 }} />
          </div>
        </div>
      )}
    </div>
  );
}
