'use client';

/**
 * Admin screen for connecting and managing inbound/outbound email mailboxes.
 * Supports IMAP/SMTP and Gmail (API or OAuth-over-IMAP), listing connected
 * accounts with enable/sync/route controls, a connection test, and an add-account
 * flow. Also surfaces the Gmail OAuth round-trip result and auto-poll status.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useSession } from '@/lib/session';
import { useSystemSettings } from '@/lib/settings/client';

interface Account {
  id: string;
  name: string;
  address: string;
  kind: 'imap_smtp' | 'gmail_oauth' | 'gmail_api';
  enabled: boolean;
  departmentId: string | null;
  defaultPriority: string;
  imapHost: string | null;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  authUser: string | null;
  hasPassword: boolean;
  connected: boolean;
  syncEnabled: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

interface Status {
  googleConfigured: boolean;
  redirectUri: string;
  pollSeconds: number;
}

// Default form values for a new IMAP/SMTP mailbox (secure ports/TLS on).
const blankImap = () => ({
  name: 'Support inbox',
  address: '',
  authUser: '',
  authPass: '',
  imapHost: '',
  imapPort: 993,
  imapSecure: true,
  smtpHost: '',
  smtpPort: 465,
  smtpSecure: true,
  departmentId: '',
  defaultPriority: 'normal',
});

/** Admin screen to add, test, route, and remove email mailboxes (IMAP/SMTP + Gmail). */
export function EmailSettingsScreen() {
  const t = useTranslations('emailSettings');
  const tc = useTranslations('common');
  const { priorities, priorityMeta } = useSystemSettings();
  const priorityOptions = priorities.map((p) => ({ value: p.key, label: priorityMeta(p.key).label }));
  const { toast } = useToast();
  const confirm = useConfirm();
  const { departments } = useSession();
  const [status, setStatus] = useState<Status | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState<null | 'imap_smtp' | 'gmail'>(null);
  const freshImap = () => ({ ...blankImap(), name: t('defaultMailboxName') });
  const [form, setForm] = useState(freshImap);
  const [gmailName, setGmailName] = useState(() => t('defaultGmailName'));

  async function refresh() {
    const [s, a] = await Promise.all([
      fetch('/api/email/status', { cache: 'no-store' }),
      fetch('/api/email/accounts', { cache: 'no-store' }),
    ]);
    if (s.ok) setStatus(await s.json());
    if (a.ok) setAccounts((await a.json()).accounts as Account[]);
  }

  useEffect(() => {
    refresh();
    // Surface the OAuth round-trip result.
    const params = new URLSearchParams(window.location.search);
    const r = params.get('email');
    if (r === 'connected') toast(t('toastGmailConnected'), 'success');
    else if (r === 'error') toast(t('toastGmailConnectFailed', { reason: params.get('reason') || t('unknown') }), 'error');
    if (r) window.history.replaceState({}, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function up<K extends keyof ReturnType<typeof blankImap>>(k: K, v: ReturnType<typeof blankImap>[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function createImap() {
    if (!form.address || !form.imapHost || !form.smtpHost || !form.authPass) {
      toast(t('errorRequiredFields'), 'error');
      return;
    }
    setBusy('create');
    const res = await fetch('/api/email/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        kind: 'imap_smtp',
        authUser: form.authUser || form.address,
        departmentId: form.departmentId || null,
      }),
    });
    setBusy(null);
    if (res.ok) {
      setAdding(null);
      setForm(freshImap());
      await refresh();
      toast(t('toastMailboxAdded'), 'success');
    } else {
      toast((await res.json().catch(() => ({}))).error || t('errorCouldNotAdd'), 'error');
    }
  }

  // Kick off (or reconnect) Google OAuth via a full-page redirect to our start route.
  function connectGmail(kind: 'gmail_api' | 'gmail_oauth', accountId?: string) {
    const qs = new URLSearchParams({ name: gmailName, kind });
    if (accountId) qs.set('accountId', accountId);
    window.location.href = `/api/email/oauth/start?${qs.toString()}`;
  }

  const transportLabel = (k: Account['kind']) =>
    k === 'gmail_api' ? t('transportGmailApi') : k === 'gmail_oauth' ? t('transportGmailImap') : t('transportImapSmtp');

  async function test(a: Account) {
    setBusy(a.id);
    const res = await fetch(`/api/email/accounts/${a.id}/test`, { method: 'POST' });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (d.ok) toast(t('toastConnectionOk'), 'success');
    else toast(d.error || t('errorConnectionFailed'), 'error');
    refresh();
  }

  async function patch(a: Account, body: Record<string, unknown>) {
    await fetch(`/api/email/accounts/${a.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    refresh();
  }

  async function remove(a: Account) {
    const ok = await confirm({ title: t('removeMailboxTitle'), message: t('removeMailboxMessage', { name: a.name, address: a.address }), confirmLabel: t('remove'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/email/accounts/${a.id}`, { method: 'DELETE' });
    if (res.ok) {
      refresh();
      toast(t('toastMailboxRemoved'), 'success');
    }
  }

  async function syncNow() {
    setBusy('sync');
    const res = await fetch('/api/email/sync', { method: 'POST' });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (d.ok) {
      toast(t('toastSynced', { accounts: d.accounts, created: d.created, appended: d.appended }) + (d.errors?.length ? ' ' + t('toastSyncErrors', { errors: d.errors.join('; ') }) : ''), d.errors?.length ? 'error' : 'success');
      refresh();
    } else {
      toast(t('errorSyncFailed'), 'error');
    }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 860 }}>
      <div className="settings-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <h2 className="settings-section__title">{t('title')}</h2>
            <p className="settings-hint">
              {t('intro')}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={syncNow} loading={busy === 'sync'} leadingIcon={<Icon n="refresh-cw" size={15} />}>
            {t('syncNow')}
          </Button>
        </div>
        {status && status.pollSeconds >= 15 ? (
          <p className="settings-hint" style={{ marginTop: 6 }}><Icon n="check" size={13} /> {t('autoPollOn', { seconds: status.pollSeconds })}</p>
        ) : (
          <p className="settings-hint" style={{ marginTop: 6 }}>{t('autoPollOffPrefix')} <code>EMAIL_POLL_SECONDS</code> {t('autoPollOffSuffix')}</p>
        )}
      </div>

      {/* Existing accounts */}
      <div className="settings-section">
        <h3 className="settings-section__subtitle">{t('connectedMailboxes', { count: accounts.length })}</h3>
        {accounts.length === 0 ? (
          <p className="settings-hint">{t('noMailboxes')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {accounts.map((a) => (
              <div key={a.id} className="rule-card" style={{ opacity: a.enabled ? 1 : 0.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Icon n={a.kind === 'imap_smtp' ? 'server' : 'mail'} size={16} />
                    <strong>{a.name}</strong>
                    <span className="settings-hint" style={{ margin: 0 }}>{a.address}</span>
                    <Badge tone={a.connected ? 'success' : 'neutral'}>{transportLabel(a.kind)}</Badge>
                    {a.connected ? <Badge tone="success">{t('connected')}</Badge> : <Badge tone="warning">{t('notConnected')}</Badge>}
                    {a.lastError && <Badge tone="danger">{t('error')}</Badge>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button role="switch" aria-checked={a.enabled} className={'switch switch--sm' + (a.enabled ? ' switch--on' : '')} onClick={() => patch(a, { enabled: !a.enabled })} title={t('enableDisable')}>
                      <span className="switch__knob" />
                    </button>
                    <IconButton label={t('removeMailboxTitle')} size="sm" onClick={() => remove(a)}>
                      <Icon n="trash-2" size={15} />
                    </IconButton>
                  </div>
                </div>
                <div className="settings-hint" style={{ marginTop: 6 }}>
                  {t('routesTo', { team: departments.find((d) => d.id === a.departmentId)?.name || t('noTeamLower'), priority: priorityMeta(a.defaultPriority).label })} ·{' '}
                  {a.lastSyncAt ? t('lastSynced', { date: new Date(a.lastSyncAt).toLocaleString() }) : t('neverSynced')}
                  {a.lastError ? ' ' + t('lastError', { error: a.lastError }) : ''}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Button variant="ghost" size="sm" onClick={() => test(a)} loading={busy === a.id} leadingIcon={<Icon n="plug" size={14} />}>
                    {t('testConnection')}
                  </Button>
                  {(a.kind === 'gmail_oauth' || a.kind === 'gmail_api') && (
                    <Button variant="ghost" size="sm" onClick={() => connectGmail(a.kind as 'gmail_api' | 'gmail_oauth', a.id)} leadingIcon={<Icon n="refresh-cw" size={14} />}>
                      {a.connected ? t('reconnect') : t('connectGoogle')}
                    </Button>
                  )}
                  <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                    <input type="checkbox" checked={a.syncEnabled} onChange={(e) => patch(a, { syncEnabled: e.target.checked })} /> {t('pollForNewMail')}
                  </label>
                  <Select
                    aria-label={t('routeToTeam')}
                    value={a.departmentId || ''}
                    onChange={(e) => patch(a, { departmentId: e.target.value || null })}
                    options={[{ value: '', label: t('noTeam') }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add account */}
      <div className="settings-section">
        <h3 className="settings-section__subtitle">{t('addMailbox')}</h3>
        {!adding && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => setAdding('gmail')} leadingIcon={<Icon n="mail" size={16} />}>
              {t('connectGmailButton')}
            </Button>
            <Button variant="secondary" onClick={() => setAdding('imap_smtp')} leadingIcon={<Icon n="server" size={16} />}>
              {t('imapSmtpButton')}
            </Button>
          </div>
        )}

        {adding === 'gmail' && (
          <div className="rule-card" style={{ marginTop: 10 }}>
            {status?.googleConfigured ? (
              <>
                <Input label={t('mailboxLabel')} value={gmailName} onChange={(e) => setGmailName(e.target.value)} />
                <p className="settings-hint">
                  {t('gmailSignInIntro')}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 10, border: '1px solid var(--brass-100)', borderRadius: 8 }}>
                    <div>
                      <div style={{ font: 'var(--type-label)', color: 'var(--text-strong)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {t('gmailApiHttps')} <Badge tone="success">{t('recommended')}</Badge>
                      </div>
                      <div className="settings-hint" style={{ margin: 0 }}>{t('gmailApiDesc')}</div>
                    </div>
                    <Button variant="primary" onClick={() => connectGmail('gmail_api')} leadingIcon={<Icon n="mail" size={16} />}>{t('connect')}</Button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                    <div>
                      <div style={{ font: 'var(--type-label)', color: 'var(--text-strong)' }}>{t('gmailViaImapSmtp')}</div>
                      <div className="settings-hint" style={{ margin: 0 }}>{t('gmailImapDesc')}</div>
                    </div>
                    <Button variant="secondary" onClick={() => connectGmail('gmail_oauth')}>{t('connect')}</Button>
                  </div>
                </div>
                <div style={{ marginTop: 10 }}><Button variant="ghost" onClick={() => setAdding(null)}>{tc('cancel')}</Button></div>
              </>
            ) : (
              <div>
                <p className="settings-hint">
                  {t('gmailNotConfiguredPrefix')} <code>GOOGLE_CLIENT_ID</code> {t('and')} <code>GOOGLE_CLIENT_SECRET</code>. {t('gmailNotConfiguredSuffix')}
                </p>
                <code style={{ display: 'block', padding: '6px 8px', background: 'var(--neutral-100)', borderRadius: 6, margin: '6px 0' }}>{status?.redirectUri}</code>
                <p className="settings-hint">{t('gmailUseImapInstead')}</p>
                <Button variant="ghost" onClick={() => setAdding(null)}>{t('close')}</Button>
              </div>
            )}
          </div>
        )}

        {adding === 'imap_smtp' && (
          <div className="rule-card" style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p className="settings-hint">
              {t('imapIntroPrefix')}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer"> {t('appPassword')}</a> —
              {t('imapIntroHost')} <code>imap.gmail.com</code> / <code>smtp.gmail.com</code>.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Input label={t('mailboxLabel')} value={form.name} onChange={(e) => up('name', e.target.value)} />
              <Input label={t('emailAddress')} value={form.address} onChange={(e) => up('address', e.target.value)} placeholder={t('emailAddressPlaceholder')} />
              <Input label={t('imapHost')} value={form.imapHost} onChange={(e) => up('imapHost', e.target.value)} placeholder="imap.gmail.com" />
              <Input label={t('imapPort')} type="number" value={form.imapPort} onChange={(e) => up('imapPort', Number(e.target.value))} />
              <Input label={t('smtpHost')} value={form.smtpHost} onChange={(e) => up('smtpHost', e.target.value)} placeholder="smtp.gmail.com" />
              <Input label={t('smtpPort')} type="number" value={form.smtpPort} onChange={(e) => up('smtpPort', Number(e.target.value))} />
              <Input label={t('loginUser')} value={form.authUser} onChange={(e) => up('authUser', e.target.value)} placeholder={t('loginUserPlaceholder')} />
              <Input label={t('passwordAppPassword')} type="password" value={form.authPass} onChange={(e) => up('authPass', e.target.value)} />
              <Select label={t('routeToTeam')} value={form.departmentId} onChange={(e) => up('departmentId', e.target.value)} options={[{ value: '', label: t('noTeam') }, ...departments.map((d) => ({ value: d.id, label: d.name }))]} />
              <Select label={t('defaultPriority')} value={form.defaultPriority} onChange={(e) => up('defaultPriority', e.target.value)} options={priorityOptions} />
            </div>
            <div style={{ display: 'flex', gap: 16 }}>
              <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="checkbox" checked={form.imapSecure} onChange={(e) => up('imapSecure', e.target.checked)} /> {t('imapTls')}
              </label>
              <label className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="checkbox" checked={form.smtpSecure} onChange={(e) => up('smtpSecure', e.target.checked)} /> {t('smtpTls')}
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="primary" onClick={createImap} loading={busy === 'create'}>{t('addMailboxButton')}</Button>
              <Button variant="ghost" onClick={() => { setAdding(null); setForm(freshImap()); }}>{tc('cancel')}</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
