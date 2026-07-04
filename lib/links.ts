/**
 * Deep-link URL builders + a click guard, shared by the navigation and the
 * ticket list. Keeping these in one place means the URLs the app pushes to
 * history (see app/(app)/page.tsx) and the hrefs on real <a> links stay in sync,
 * so middle-click / Cmd-click / right-click "open in new tab" all work natively.
 */

/** URL for a top-level section. The inbox is plain "/"; everything else is `?view=`. */
export function viewHref(route: string): string {
  return route === 'queue' ? '/' : `/?view=${encodeURIComponent(route)}`;
}

/** URL for an open ticket. */
export function ticketHref(id: string): string {
  return `/?ticket=${encodeURIComponent(id)}`;
}

/** Fields of a mouse event that decide whether the browser should handle a click
 *  itself (open in a new tab/window) instead of our client-side navigation. */
interface ClickLike {
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/** True when a click on a link should be left to the browser — a non-primary
 *  button (e.g. the mouse wheel / middle button) or any modifier key — so the
 *  native "open in new tab/window" behavior is preserved. */
export function isModifiedClick(e: ClickLike): boolean {
  return !!e.button || !!e.metaKey || !!e.ctrlKey || !!e.shiftKey || !!e.altKey;
}
