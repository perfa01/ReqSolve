/**
 * Lazy background mail poller. Started on first use from a route handler (which
 * runs in the normal Node server runtime, so node-only deps resolve correctly —
 * unlike Next's instrumentation entry). Polls every active mailbox on the
 * EMAIL_POLL_SECONDS interval. No-op when the interval is unset or too small.
 */

import 'server-only';

// Survive dev hot-reloads / multiple imports via a global flag.
const g = globalThis as unknown as { __reqsolvePoller?: boolean };

/** Starts the polling interval once per process; safe to call repeatedly. */
export function ensurePoller(): void {
  if (g.__reqsolvePoller) return;
  const seconds = Number(process.env.EMAIL_POLL_SECONDS || 0);
  if (!seconds || seconds < 15) return;
  g.__reqsolvePoller = true;

  let running = false;
  const tick = async () => {
    if (running) return; // never overlap polls
    running = true;
    try {
      const { syncAllAccounts } = await import('./sync');
      const r = await syncAllAccounts();
      if (r.created || r.appended) console.log(`[reqsolve] email poll: +${r.created} new, +${r.appended} replies`);
      if (r.errors.length) console.warn('[reqsolve] email poll errors:', r.errors.join('; '));
    } catch (e) {
      console.error('[reqsolve] email poll failed:', (e as Error).message);
    } finally {
      running = false;
    }
  };
  const handle = setInterval(tick, seconds * 1000);
  if (typeof handle.unref === 'function') handle.unref();
  console.log(`[reqsolve] email polling every ${seconds}s`);
}
