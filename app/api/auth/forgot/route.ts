/**
 * Auth: self-service "forgot password" request. Public, rate-limited, and
 * deliberately enumeration-safe (same response whether or not the email exists).
 */
import { clientKey, error, json, rateLimit, validateEmail } from '@/lib/api';
import { createPasswordReset } from '@/lib/auth';
import { sendNotificationEmail } from '@/lib/email/send';

// Self-service password reset request. Always responds the same way regardless
// of whether the email exists (no account enumeration). The reset link is
// emailed to the address via the configured mailbox; in development only it is
// also returned in the response so the flow is testable without a mail server.
//
// The token is a credential (it grants a password change) so it is NEVER logged
// or echoed to non-dev responses — logging it would be an account-takeover risk.
export async function POST(req: Request) {
  if (!rateLimit(clientKey(req, 'forgot'), 5, 15 * 60 * 1000)) {
    return error('Too many requests. Please wait a while and try again.', 429);
  }

  const body = await req.json().catch(() => ({}));
  const email = validateEmail(body.email);

  const generic = { ok: true } as Record<string, unknown>;
  if (!email) return json(generic);

  const token = await createPasswordReset(email);
  if (token) {
    const origin = req.headers.get('origin') || process.env.APP_URL || '';
    const link = `${origin}/reset/${token}`;
    // Deliver the link by email. Best-effort: if no mailbox is configured the
    // send is a no-op, and we still avoid logging the secret token.
    await sendNotificationEmail(
      email,
      'Reset your ReqSolve password',
      `We received a request to reset your ReqSolve password.\n\nUse this link to choose a new password:\n${link}\n\nIf you didn't request this, you can safely ignore this email.`,
    );
    if (process.env.NODE_ENV !== 'production') generic.devResetUrl = link;
  }
  return json(generic);
}
