// Login page: shows the sign-in form, or the first-run setup form when the
// instance has no accounts yet. Signed-in users are bounced to the app.
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { countUsers, getSessionUser } from '@/lib/auth';

/** /login page — renders sign-in or first-run setup; redirects authenticated users home. */
// Already signed in? Go straight to the app. Otherwise show login, or first-run
// setup when no accounts exist yet.
export default async function LoginPage() {
  if (await getSessionUser()) redirect('/');
  const needsSetup = (await countUsers()) === 0;
  return <AuthForm needsSetup={needsSetup} />;
}
