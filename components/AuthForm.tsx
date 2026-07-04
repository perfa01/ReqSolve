'use client';

/**
 * Authentication screen for the agent app. Renders either the sign-in form or
 * (when `needsSetup`) the first-run "create admin" form, plus a forgot-password
 * flow toggled via local `mode` state. On success it does a full-page navigation
 * so the server layout re-runs with the fresh session.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

/** Where to go after sign-in: the `?next=` target if it's a safe same-origin
 *  path (blocks open redirects to `//evil.com` or absolute URLs), else the app root. */
function safeNext(): string {
  if (typeof window === 'undefined') return '/';
  const n = new URLSearchParams(window.location.search).get('next');
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/';
}

/** Sign-in / first-run setup / forgot-password form. `needsSetup` switches the
 *  form into "create the first admin account" mode. */
export function AuthForm({ needsSetup }: { needsSetup: boolean }) {
  const t = useTranslations('auth');
  const [mode, setMode] = useState<'auth' | 'forgot'>('auth');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  async function submitForgot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setForgotMsg(null);
    setDevResetUrl(null);
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      setForgotMsg(t('resetSent'));
      if (data.devResetUrl) setDevResetUrl(data.devResetUrl);
    } catch {
      setForgotMsg(t('networkError'));
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(needsSetup ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(needsSetup ? { name, email, password } : { email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t('genericError'));
        setBusy(false);
        return;
      }
      // Full navigation so the server layout re-runs with the new session.
      // Honor ?next= (e.g. a ticket deep link that bounced through login).
      window.location.href = safeNext();
    } catch {
      setError(t('networkError'));
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/reqsolve-mark.svg" alt="" width={36} height={36} />
          <span className="auth__wordmark">ReqSolve</span>
        </div>

        {mode === 'forgot' ? (
          <>
            <h1 className="auth__title">{t('resetTitle')}</h1>
            <p className="auth__sub">{t('resetSubtitle')}</p>
            <form onSubmit={submitForgot} className="auth__form">
              <Input label={t('email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('emailPlaceholder')} autoFocus required />
              {forgotMsg && <div className="account__ok">{forgotMsg}</div>}
              {devResetUrl && (
                <div className="auth__dev">
                  {t('devNoMail')}
                  <br />
                  <a href={devResetUrl}>{devResetUrl}</a>
                </div>
              )}
              <Button type="submit" variant="primary" size="lg" block loading={busy} disabled={busy}>
                {t('sendResetLink')}
              </Button>
              <button type="button" className="auth__link" onClick={() => { setMode('auth'); setForgotMsg(null); setDevResetUrl(null); }}>
                {t('backToSignIn')}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="auth__title">{needsSetup ? t('createAdminTitle') : t('signInTitle')}</h1>
            <p className="auth__sub">{needsSetup ? t('createAdminSubtitle') : t('signInSubtitle')}</p>

            <form onSubmit={submit} className="auth__form">
              {needsSetup && (
                <Input label={t('yourName')} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('yourNamePlaceholder')} autoFocus required />
              )}
              <Input
                label={t('email')}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('emailPlaceholder')}
                autoFocus={!needsSetup}
                required
              />
              <Input
                label={t('password')}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? t('passwordSetupPlaceholder') : t('passwordPlaceholder')}
                required
              />

              {error && <div className="auth__error">{error}</div>}

              <Button type="submit" variant="primary" size="lg" block loading={busy} disabled={busy}>
                {needsSetup ? t('createAccount') : t('signIn')}
              </Button>
              {!needsSetup && (
                <button type="button" className="auth__link" onClick={() => { setMode('forgot'); setError(null); }}>
                  {t('forgotPassword')}
                </button>
              )}
            </form>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <LanguageSwitcher />
        </div>
      </div>
      <p className="auth__foot">{t('footer')}</p>
    </div>
  );
}
