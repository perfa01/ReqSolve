// Reports email/OAuth config status for the admin settings UI (no secrets).
import { isResponse, json, requireAdmin } from '@/lib/api';
import { googleConfigured, redirectUri } from '@/lib/email/oauth';

// Returns whether Gmail OAuth is configured, the redirect URI, and the poll interval (admin only).
export async function GET() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  return json({
    googleConfigured: googleConfigured(),
    redirectUri: redirectUri(),
    pollSeconds: Number(process.env.EMAIL_POLL_SECONDS || 0),
  });
}
