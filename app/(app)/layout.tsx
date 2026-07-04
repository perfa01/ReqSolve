// Auth gate for the authenticated app shell: redirects to /login when there's no
// session, otherwise mounts the client Providers with the resolved user.
import { redirect } from 'next/navigation';
import { Providers } from '@/components/Providers';
import { getSessionUser } from '@/lib/auth';

/** Layout for the (app) segment — server-side auth gate; redirects anonymous visitors to /login. */
// Server-side auth gate for the whole app. Unauthenticated visitors are sent to
// the login / first-run setup screen before any client code runs.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return <Providers initialUser={user}>{children}</Providers>;
}
