// Password-reset page: validates the emailed token and renders the reset form
// (with the target email when the token resolves). Signed-in users are redirected.
import { redirect } from 'next/navigation';
import { ResetForm } from '@/components/ResetForm';
import { getResetTarget, getSessionUser } from '@/lib/auth';

/** /reset/:token page — renders the password-reset form for a reset token. */
export default async function ResetPage({ params }: { params: { token: string } }) {
  if (await getSessionUser()) redirect('/');
  const target = await getResetTarget(params.token);
  return <ResetForm token={params.token} email={target?.email ?? null} />;
}
