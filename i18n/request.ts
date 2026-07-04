/**
 * next-intl request configuration.
 *
 * next-intl needs this server-side config to exist (wired via the
 * `createNextIntlPlugin` call in next.config.js). It's loaded whenever a page is
 * rendered — including by `NextIntlClientProvider` in the root layout, which
 * reads it to fill locale/formatting defaults. Without it, every page throws
 * "Couldn't find next-intl config file" at runtime (the build never renders the
 * dynamic pages, so this only surfaces when the server actually serves a page).
 *
 * Cookie-based locale (no route segment): English is the default; `de` is opt-in
 * via the NEXT_LOCALE cookie (set at login from the user's saved locale and by
 * the in-app language switcher). Mirrors the logic in app/layout.tsx.
 */

import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import en from '@/messages/en.json';
import de from '@/messages/de.json';

const MESSAGES = { en, de } as const;
type Locale = keyof typeof MESSAGES;

export default getRequestConfig(async () => {
  const cookie = cookies().get('NEXT_LOCALE')?.value;
  const locale: Locale = cookie === 'de' ? 'de' : 'en';
  return { locale, messages: MESSAGES[locale] };
});
