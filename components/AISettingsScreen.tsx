'use client';

/**
 * AISettingsScreen — admin screen for configuring the AI provider.
 *
 * The customer picks ONE provider from the full catalog (Anthropic, OpenAI,
 * Gemini, Mistral, Azure, Groq, xAI, DeepSeek, OpenRouter, Together, Ollama,
 * a custom OpenAI-compatible endpoint, or Microsoft 365 Copilot) and enters ONE
 * API key — every AI feature then runs on it. The admin can override the model
 * and (for self-hosted / Azure / custom) the base URL. Ollama embeddings stay
 * local regardless of this choice. State is hydrated from /api/ai/status and
 * /api/ai/copilot/status.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PROVIDER_PRESETS, providerPreset, type ProviderId } from '@/lib/ai/presets';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';

type Flags = { suggestions: boolean; cleanup: boolean; priority: boolean; routing: boolean; requests: boolean; summary: boolean };
interface AIStatus {
  configured: boolean;
  provider: ProviderId;
  copilotConfigured: boolean;
  features: Flags;
  embeddings: string;
  embedModel?: string;
  model: string | null;
  baseUrl: string | null;
}
interface CopilotStatus {
  configured: boolean;
  tenantId: string | null;
  clientId: string | null;
  hasSecret: boolean;
  connected: boolean;
  account: string | null;
}

const FEATURE_KEYS: (keyof Flags)[] = ['suggestions', 'cleanup', 'priority', 'routing', 'requests', 'summary'];

/** Provider/feature configuration screen; see file header. */
export function AISettingsScreen() {
  const t = useTranslations('aiSettings');
  const { toast } = useToast();
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [copilot, setCopilot] = useState<CopilotStatus | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [modelInput, setModelInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState('');
  const [cp, setCp] = useState({ tenantId: '', clientId: '', clientSecret: '' });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Re-fetch both status endpoints and reconcile form fields with persisted values.
  async function refresh() {
    const [s, c] = await Promise.all([
      fetch('/api/ai/status', { cache: 'no-store' }),
      fetch('/api/ai/copilot/status', { cache: 'no-store' }),
    ]);
    if (s.ok) {
      const data: AIStatus = await s.json();
      setStatus(data);
      setModelInput(data.model ?? '');
      setBaseUrlInput(data.baseUrl ?? '');
    }
    if (c.ok) {
      const data: CopilotStatus = await c.json();
      setCopilot(data);
      setCp((prev) => ({ tenantId: data.tenantId ?? prev.tenantId, clientId: data.clientId ?? prev.clientId, clientSecret: '' }));
    }
  }
  useEffect(() => {
    refresh();
    // Surface the OAuth callback result (it redirects back to /?copilot=…).
    const p = new URLSearchParams(window.location.search);
    const c = p.get('copilot');
    if (c === 'connected') toast(t('toast.msAccountConnected'), 'success');
    else if (c === 'error') toast(t('toast.couldNotConnect', { reason: p.get('reason') || t('unknownError') }), 'error');
    if (c) window.history.replaceState({}, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shared PATCH helper for AI settings: persists, refreshes, and toasts the outcome.
  async function putAI(patch: unknown, okMsg?: string) {
    setSaving(true);
    const res = await fetch('/api/ai/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    setSaving(false);
    if (res.ok) {
      await refresh();
      if (okMsg) toast(okMsg, 'success');
    } else {
      toast(t('toast.couldNotSave'), 'error');
    }
    return res.ok;
  }

  // Switching provider resets the model + base-URL overrides so the new provider's
  // own defaults take effect (the admin can then override them for that provider).
  async function setProvider(provider: ProviderId) {
    if (status?.provider === provider) return;
    await putAI({ provider, model: null, baseUrl: null }, t('toast.providerSwitched', { provider: providerPreset(provider).label }));
  }

  async function saveKey() {
    if (!keyInput.trim()) return;
    if (await putAI({ apiKey: keyInput.trim() }, t('toast.apiKeySaved'))) setKeyInput('');
  }
  async function removeKey() {
    await putAI({ apiKey: null }, t('toast.apiKeyRemoved'));
  }
  async function saveModelEndpoint() {
    const patch: { model: string | null; baseUrl?: string | null } = { model: modelInput.trim() || null };
    if (preset.needsBaseUrl) patch.baseUrl = baseUrlInput.trim() || null;
    await putAI(patch, t('toast.modelSaved'));
  }
  async function testKey() {
    setTesting(true);
    const res = await fetch('/api/ai/settings', { method: 'POST' });
    setTesting(false);
    const data = await res.json().catch(() => ({}));
    toast(res.ok ? t('toast.connectionOk') : data.error || t('toast.testFailed'), res.ok ? 'success' : 'error');
  }

  async function saveCopilot() {
    const patch: Record<string, string> = { tenantId: cp.tenantId.trim(), clientId: cp.clientId.trim() };
    // Only send the secret when the user typed a new one (kept blank after save).
    if (cp.clientSecret.trim()) patch.clientSecret = cp.clientSecret.trim();
    if (await putAI({ copilot: patch }, t('toast.copilotConfigSaved'))) setCp((p) => ({ ...p, clientSecret: '' }));
  }
  async function testCopilot() {
    setTesting(true);
    const res = await fetch('/api/ai/copilot/test', { method: 'POST' });
    setTesting(false);
    const data = await res.json().catch(() => ({}));
    toast(res.ok ? t('toast.connectionOkCopilot') : data.error || t('toast.testFailed'), res.ok ? 'success' : 'error');
  }
  async function disconnectCopilot() {
    const res = await fetch('/api/ai/copilot/disconnect', { method: 'POST' });
    if (res.ok) {
      await refresh();
      toast(t('toast.msAccountDisconnected'), 'info');
    }
  }

  const provider = status?.provider ?? 'anthropic';
  const preset = providerPreset(provider);
  const isCopilot = preset.kind === 'copilot';

  return (
    <div className="users">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
      </div>

      {/* Provider selector */}
      <div className="ai-key-card" style={{ marginBottom: 14 }}>
        <div className="ai-key-card__title" style={{ marginBottom: 4 }}>{t('providerSectionTitle')}</div>
        <div className="ai-key-card__sub" style={{ marginBottom: 12 }}>{t('providerSectionSub')}</div>
        <Select
          label={t('providerLabel')}
          value={provider}
          disabled={saving}
          onChange={(e) => setProvider(e.target.value as ProviderId)}
          options={PROVIDER_PRESETS.map((p) => ({ value: p.id, label: p.region ? `${p.label} — ${p.region}` : p.label }))}
          hint={preset.region ? t('providerRegionHint', { region: preset.region }) : undefined}
        />
        {preset.docsUrl && (
          <p className="ai-key-card__note" style={{ marginTop: 8 }}>
            <a href={preset.docsUrl} target="_blank" rel="noreferrer">{t('whereToGetKey')}</a>
          </p>
        )}
      </div>

      {isCopilot && (
        <div className="ai-data-note" style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 8, background: 'var(--surface-sunken)', fontSize: 13, lineHeight: 1.5 }}>
          {t.rich('copilotExperimental', { strong: (chunks) => <strong>{chunks}</strong> })}
        </div>
      )}

      {/* Model + endpoint (OpenAI-compatible / Anthropic providers) */}
      {!isCopilot && (
        <div className="ai-key-card" style={{ marginBottom: 14 }}>
          <div className="ai-key-card__title" style={{ marginBottom: 10 }}>{t('modelSectionTitle')}</div>
          <div className="form-row" style={{ alignItems: 'flex-end' }}>
            <Input
              label={t('modelLabel')}
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              placeholder={preset.defaultModel || t('modelPlaceholder')}
              hint={t('modelHint')}
            />
            {preset.needsBaseUrl && (
              <Input
                label={t('baseUrlLabel')}
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                placeholder={preset.baseUrl || 'https://…'}
                hint={t('baseUrlHint')}
              />
            )}
            <Button variant="secondary" onClick={saveModelEndpoint} loading={saving} disabled={saving}>{t('saveModel')}</Button>
          </div>
        </div>
      )}

      {/* Provider API key card (hidden for keyless providers such as a local Ollama) */}
      {!preset.keyless && (
        <div className="ai-key-card">
          <div className="ai-key-card__head">
            <span className="ai-panel__icon"><Icon n="wand" size={16} /></span>
            <div style={{ flex: 1 }}>
              <div className="ai-key-card__title">{isCopilot ? t('anthropicKeyTitle') : t('providerKeyTitle', { provider: preset.label })}</div>
              <div className="ai-key-card__sub">{isCopilot ? t('copilotDelegatesNote') : t('providerKeySub')}</div>
            </div>
            {status?.configured ? <Badge tone="success">{t('connected')}</Badge> : <Badge tone="warning">{t('notConfigured')}</Badge>}
          </div>
          <div className="form-row" style={{ alignItems: 'flex-end', marginTop: 14 }}>
            <Input label={status?.configured ? t('replaceApiKey') : t('apiKey')} type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder={preset.keyHint || 'sk-…'} />
            <Button variant="primary" onClick={saveKey} loading={saving} disabled={!keyInput.trim() || saving}>{t('saveKey')}</Button>
          </div>
          {status?.configured && !isCopilot && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <Button variant="secondary" size="sm" onClick={testKey} loading={testing} disabled={testing}>{t('testConnection')}</Button>
              <Button variant="ghost" size="sm" onClick={removeKey}>{t('removeKey')}</Button>
            </div>
          )}
          {status?.configured && isCopilot && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <Button variant="ghost" size="sm" onClick={removeKey}>{t('removeKey')}</Button>
            </div>
          )}
        </div>
      )}

      {preset.keyless && (
        <div className="ai-key-card">
          <div className="ai-key-card__head">
            <span className="ai-panel__icon"><Icon n="wand" size={16} /></span>
            <div style={{ flex: 1 }}>
              <div className="ai-key-card__title">{t('keylessTitle', { provider: preset.label })}</div>
              <div className="ai-key-card__sub">{t('keylessSub')}</div>
            </div>
            <Badge tone="success">{t('connected')}</Badge>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <Button variant="secondary" size="sm" onClick={testKey} loading={testing} disabled={testing}>{t('testConnection')}</Button>
          </div>
        </div>
      )}

      {/* Microsoft 365 Copilot card */}
      {isCopilot && (
        <div className="ai-key-card" style={{ marginTop: 14 }}>
          <div className="ai-key-card__head">
            <span className="ai-panel__icon"><Icon n="sparkles" size={16} /></span>
            <div style={{ flex: 1 }}>
              <div className="ai-key-card__title">{t('copilotTitle')}</div>
              <div className="ai-key-card__sub">{t('copilotSub')}</div>
            </div>
            {copilot?.connected ? <Badge tone="success">{t('connected')}</Badge> : copilot?.configured ? <Badge tone="warning">{t('notConnected')}</Badge> : <Badge tone="warning">{t('notConfigured')}</Badge>}
          </div>

          <div className="ai-data-note" style={{ margin: '12px 0', padding: '10px 12px', borderRadius: 8, background: 'var(--surface-sunken)', fontSize: 13, lineHeight: 1.5 }}>
            {t.rich('copilotDataNote', { strong: (chunks) => <strong>{chunks}</strong> })}
          </div>

          <div style={{ marginBottom: 10, fontSize: 12 }}>
            {t.rich('copilotSetup', {
              strong: (chunks) => <strong>{chunks}</strong>,
              code: () => <code>{(typeof window !== 'undefined' ? window.location.origin : '') + '/api/ai/copilot/callback'}</code>,
            })}
          </div>

          <div className="form-row" style={{ marginTop: 6 }}>
            <Input label={t('tenantId')} value={cp.tenantId} onChange={(e) => setCp({ ...cp, tenantId: e.target.value })} placeholder="00000000-0000-0000-0000-000000000000" />
            <Input label={t('clientId')} value={cp.clientId} onChange={(e) => setCp({ ...cp, clientId: e.target.value })} placeholder="00000000-0000-0000-0000-000000000000" />
          </div>
          <div className="form-row" style={{ alignItems: 'flex-end', marginTop: 10 }}>
            <Input label={copilot?.hasSecret ? t('replaceClientSecret') : t('clientSecret')} type="password" value={cp.clientSecret} onChange={(e) => setCp({ ...cp, clientSecret: e.target.value })} placeholder={t('clientSecretPlaceholder')} />
            <Button variant="primary" onClick={saveCopilot} loading={saving} disabled={saving || !cp.tenantId.trim() || !cp.clientId.trim() || (!cp.clientSecret.trim() && !copilot?.hasSecret)}>{t('saveConfiguration')}</Button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" onClick={() => { window.location.href = '/api/ai/copilot/connect'; }} disabled={!copilot?.configured}>
              {copilot?.connected ? t('reconnectMsAccount') : t('connectMsAccount')}
            </Button>
            {copilot?.connected && <Button variant="secondary" size="sm" onClick={testCopilot} loading={testing} disabled={testing}>{t('testConnection')}</Button>}
            {copilot?.connected && <Button variant="ghost" size="sm" onClick={disconnectCopilot}>{t('disconnect')}</Button>}
            {copilot?.connected && copilot.account && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('connectedAs', { account: copilot.account })}</span>}
          </div>
          <p className="ai-key-card__note" style={{ marginTop: 10 }}>
            {t('copilotLicenseNote')}
          </p>
        </div>
      )}

      <div className="ai-features" style={{ marginTop: 14 }}>
        {FEATURE_KEYS.map((key) => (
          <div className="ai-feature" key={key}>
            <div className="ai-feature__body">
              <div className="ai-feature__title">{t(`features.${key}.title`)}</div>
              <div className="ai-feature__desc">{t(`features.${key}.desc`)}</div>
            </div>
            <button role="switch" aria-checked={status?.features[key] ?? true} className={'switch' + (status?.features[key] ? ' switch--on' : '')} onClick={() => putAI({ features: { [key]: !(status?.features[key]) } })}>
              <span className="switch__knob" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
