'use client';

/**
 * ResetForm — password-reset card shown on the reset page. Renders one of three
 * states based on token validity and submission: expired/invalid link, the
 * password entry form, or a success confirmation. Posts to /api/auth/reset.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';

/**
 * Password-reset form. `email` is null when the token is missing/expired,
 * which drives the "expired link" branch in the render.
 */
export function ResetForm({ token, email }: { token: string; email: string | null }) {
  const t = useTranslations('reset');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Confirm-match is checked client-side; strength (length >= 8) is gated on the button.
    if (password !== confirm) {
      setError(t('errors.mismatch'));
      return;
    }
    setBusy(true);
    const res = await fetch('/api/auth/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) setDone(true);
    else setError(data.error || t('errors.couldNotReset'));
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/reqsolve-mark.svg" alt="" width={36} height={36} />
          <span className="auth__wordmark">ReqSolve</span>
        </div>

        {!email ? (
          <>
            <h1 className="auth__title">{t('expiredTitle')}</h1>
            <p className="auth__sub">{t('expiredSub')}</p>
            <Button variant="primary" size="lg" block onClick={() => (window.location.href = '/login')}>
              {t('backToSignIn')}
            </Button>
          </>
        ) : done ? (
          <>
            <h1 className="auth__title">{t('updatedTitle')}</h1>
            <p className="auth__sub">{t('updatedSub')}</p>
            <Button variant="primary" size="lg" block onClick={() => (window.location.href = '/login')}>
              {t('goToSignIn')}
            </Button>
          </>
        ) : (
          <>
            <h1 className="auth__title">{t('chooseTitle')}</h1>
            <p className="auth__sub">{t('chooseSub', { email })}</p>
            <form onSubmit={submit} className="auth__form">
              <Input label={t('newPassword')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('newPasswordPlaceholder')} autoFocus required />
              <Input label={t('confirmPassword')} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              {error && <div className="auth__error">{error}</div>}
              <Button type="submit" variant="primary" size="lg" block loading={busy} disabled={busy || password.length < 8}>
                {t('resetButton')}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
