// Root layout: sets <html lang>, loads fonts, and wraps the tree in the
// next-intl provider with messages chosen by the NEXT_LOCALE cookie.
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import './globals.css';
import en from '@/messages/en.json';
import de from '@/messages/de.json';

// Locale messages are loaded server-side and handed to the client provider. The
// locale is read from the NEXT_LOCALE cookie (set per user); English is the default.
const MESSAGES = { en, de } as const;
type Locale = keyof typeof MESSAGES;

export const metadata: Metadata = {
  title: 'ReqSolve — Request management',
  description: 'ReqSolve — an intelligent, cross-department request management system.',
};

/** Root layout for every route — resolves the locale and provides i18n messages. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = cookies();
  const cookie = jar.get('NEXT_LOCALE')?.value;
  const locale: Locale = cookie === 'de' ? 'de' : 'en';
  // Theme is read server-side from the `theme` cookie so the correct palette is
  // present on first paint (no flash). "dark" is opt-in; anything else is light.
  const theme = jar.get('theme')?.value === 'dark' ? 'dark' : 'light';
  return (
    <html lang={locale} data-theme={theme}>
      <head>
        {/* Hanken Grotesk (UI) + IBM Plex Mono (IDs, timestamps, metadata) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
