'use client';

/** ThemeSwitcher — toggles the UI between light and dark. Persists the choice to
 *  the `theme` cookie (read server-side in the root layout so there's no flash on
 *  next load) and flips the `data-theme` attribute live, so the change applies
 *  immediately without a reload. Presentation only. */
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

const OPTIONS = [
  { code: 'light', key: 'light' as const },
  { code: 'dark', key: 'dark' as const },
];

export function ThemeSwitcher() {
  const t = useTranslations('theme');
  const [theme, setTheme] = useState('light');

  // Initialize from the attribute the server already set (avoids a flash/mismatch).
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  }, []);

  function choose(next: string) {
    if (next === theme) return;
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  }

  return (
    <div className="lang-switch" role="group" aria-label={t('label')} style={{ display: 'inline-flex', gap: 4, border: '1px solid var(--border-default)', borderRadius: 8, padding: 2 }}>
      {OPTIONS.map((o) => (
        <button
          key={o.code}
          type="button"
          aria-pressed={theme === o.code}
          onClick={() => choose(o.code)}
          style={{
            padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 13, border: 'none',
            background: theme === o.code ? 'var(--brand)' : 'transparent',
            color: theme === o.code ? '#fff' : 'inherit',
          }}
        >
          {t(o.key)}
        </button>
      ))}
    </div>
  );
}
