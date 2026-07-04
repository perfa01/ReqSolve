/** Small helpers shared by the API route handlers. Server-only. */

import 'server-only';
import { NextResponse } from 'next/server';
import { getSessionUser, type PublicUser } from './auth';

/** JSON success response with the given status (default 200). */
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** JSON error response shaped as `{ error }` with the given status (default 400). */
export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Returns the current user or a 401 response. */
export async function requireUser(): Promise<PublicUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return error('Not authenticated', 401);
  return user;
}

/** Returns the current user if they hold a permission, else a 401/403 response. */
export async function requirePermission(perm: string): Promise<PublicUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return error('Not authenticated', 401);
  const perms = user.permissions ?? [];
  if (!(perms.includes('*') || perms.includes(perm))) return error('You don’t have permission to do that.', 403);
  return user;
}

/** Settings & administration are gated by the "settings.manage" permission. */
export async function requireAdmin(): Promise<PublicUser | NextResponse> {
  return requirePermission('settings.manage');
}

/**
 * Cross-department operations (e.g. GDPR export/erasure/retention that span all of a
 * person's tickets) require a System Admin — a Department Admin must not reach data
 * outside their departments.
 */
export async function requireSystemAdmin(): Promise<PublicUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return error('Not authenticated', 401);
  if (!user.isSystemAdmin) return error('You don’t have permission to do that.', 403);
  return user;
}

/** Narrows a guard result: true when the value is an early NextResponse (auth/permission failure). */
export function isResponse(v: unknown): v is NextResponse {
  return v instanceof NextResponse;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates and normalizes (trim + lowercase) an email; null if invalid. */
export function validateEmail(email: unknown): string | null {
  if (typeof email !== 'string') return null;
  const e = email.trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

/** Validates a password (min 8 chars); returns it unchanged or null. */
export function validatePassword(pw: unknown): string | null {
  if (typeof pw !== 'string' || pw.length < 8) return null;
  return pw;
}

/** Validates and trims a display name (1–80 chars); null if invalid. */
export function validateName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  const n = name.trim();
  return n.length >= 1 && n.length <= 80 ? n : null;
}

/* ── simple in-memory rate limiter (per process) ──
   Good enough for a single-instance deployment; swap for a shared store
   (Redis) if ReqSolve ever runs multiple instances. */
const buckets = new Map<string, { count: number; resetAt: number }>();

/** Returns true if `key` is within `limit` requests per `windowMs`, else false (throttled). */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}

/**
 * Best-effort client identifier for rate limiting.
 *
 * X-Forwarded-For is a CLIENT-controlled header, so a caller can rotate the
 * LEFT-most token to get a fresh limiter bucket every request and defeat the
 * login/reset/webform throttles. When ReqSolve runs behind a reverse proxy that
 * appends the real peer IP (the recommended deployment), the RIGHT-most hop is
 * the trustworthy one. Set TRUSTED_PROXY_HOPS to the number of proxies in front
 * of ReqSolve (default 1) so we read the correct entry; set it to 0 only if the app
 * is exposed directly (in which case XFF can't be trusted and X-Real-IP / a
 * shared 'local' bucket is used). (audit S1)
 */
export function clientKey(req: Request, scope: string): string {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? '1');
  const chain = req.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
  let ip: string | undefined;
  if (hops > 0 && chain.length) {
    // Count `hops` in from the right; clamp to the first entry we actually have.
    ip = chain[Math.max(0, chain.length - hops)];
  }
  ip = ip || req.headers.get('x-real-ip') || 'local';
  return `${scope}:${ip}`;
}
