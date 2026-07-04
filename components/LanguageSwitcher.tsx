'use client';

/** LanguageSwitcher — toggles the UI locale (en/de). Persists the choice to the
 *  user's account + NEXT_LOCALE cookie, then reloads so the server re-renders. */
import { useLocale, useTranslations } from 'next-intl';

const OPTIONS = [
  { code: 'en', key: 'english' as const },
  { code: 'de', key: 'german' as const },
];

/**
 * Switches the UI language. Sets the NEXT_LOCALE cookie for an immediate effect
 * (works on the login screen too), and persists the choice on the user when signed
 * in (the POST is a no-op/ignored if unauthenticated). Presentation only.
 */
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations('language');

  async function choose(next: string) {
    if (next === locale) return;
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    try {
      await fetch('/api/account/locale', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale: next }) });
    } catch {
      /* not signed in / offline — the cookie still applies for this browser */
    }
    window.location.reload();
  }

  return (
    <div className="lang-switch" role="group" aria-label={t('label')} style={{ display: 'inline-flex', gap: 4, border: '1px solid var(--border-default)', borderRadius: 8, padding: 2 }}>
      {OPTIONS.map((o) => (
        <button
          key={o.code}
          type="button"
          aria-pressed={locale === o.code}
          onClick={() => choose(o.code)}
          style={{
            padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 13, border: 'none',
            background: locale === o.code ? 'var(--brand)' : 'transparent',
            color: locale === o.code ? '#fff' : 'inherit',
          }}
        >
          {t(o.key)}
        </button>
      ))}
    </div>
  );
}
