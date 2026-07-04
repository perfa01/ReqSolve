/**
 * Pure upload/serve safety decisions (no server-only deps so they're unit-tested
 * directly). Used by the attachment upload guard and the download route.
 */

/**
 * File types that can execute script in-origin when served and opened, so they
 * are ALWAYS rejected on upload regardless of the admin's configurable
 * block-list (an SVG/HTML attachment is a stored-XSS vector). Lower-case, no dot.
 */
export const ALWAYS_BLOCKED_EXTENSIONS = ['svg', 'svgz', 'html', 'htm', 'xhtml', 'shtml', 'xml', 'mht', 'mhtml'];

/** True if `filename`'s extension is blocked — either always-blocked or in the
 *  admin's configured list. */
export function isBlockedFilename(filename: string, blockedExtensions: string[]): boolean {
  const ext = (filename.split('.').pop() ?? '').toLowerCase();
  if (!ext) return false;
  if (ALWAYS_BLOCKED_EXTENSIONS.includes(ext)) return true;
  return blockedExtensions.map((e) => e.toLowerCase()).includes(ext);
}

/**
 * MIME types that are safe to serve INLINE (Content-Disposition: inline) — only
 * passive raster images and PDFs. Everything else (notably image/svg+xml and any
 * text/html) is forced to download so a navigated/opened file can't run scripts.
 */
const INLINE_SAFE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/bmp',
  'application/pdf',
]);

/** True if a stored file may be served inline; SVG/HTML/unknown → download. */
export function isInlineSafeMime(mime: string): boolean {
  return INLINE_SAFE_MIMES.has((mime || '').toLowerCase());
}
