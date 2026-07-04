/**
 * SVG safety helpers for AI-proposed knowledge-base diagrams.
 *
 * Pure (no server-only deps) so it's usable on both sides: the server sanitizes
 * SVG before storing, and components render it via `svgDataUri` as an <img>.
 * Rendering an SVG through an <img src="data:…"> can NEVER execute its scripts
 * (image documents have scripting disabled), which is the real defense — the
 * sanitizer below is belt-and-suspenders for stored content.
 */

/**
 * Strips scripts, event handlers and external/JS references from an SVG so the
 * stored markup is inert. Returns '' if there's no <svg>. Defense-in-depth: the
 * primary protection is rendering via `svgDataUri` (an image, not innerHTML) and
 * never serving SVG inline.
 */
export function sanitizeSvg(svg: string): string {
  let s = String(svg);
  if (!/<svg[\s>]/i.test(s)) return '';
  // Drop executable/embedding containers entirely.
  s = s.replace(/<\s*(script|foreignObject|iframe|use|set|animate\w*)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(script|foreignObject|iframe|use|set|animate\w*)\b[^>]*\/\s*>/gi, '');
  // Remove ANY event-handler attribute (on…), in any quoting style or unquoted.
  s = s.replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Drop href/xlink:href/src that aren't in-document (#…): kills javascript:, data:, and external refs.
  s = s.replace(/\s(?:xlink:href|href|src)\s*=\s*(?:"(?!\s*#)[^"]*"|'(?!\s*#)[^']*'|(?!#)[^\s>]+)/gi, '');
  // Keep only the outer <svg>…</svg> fragment.
  const m = s.match(/<svg[\s\S]*<\/svg>/i);
  return (m ? m[0] : '').slice(0, 20_000);
}

/**
 * Encodes an SVG string as an `image/svg+xml` data URI for use as an <img> src.
 * Loaded this way the SVG is a passive image — its scripts/handlers never run —
 * so diagrams are safe to display without dangerouslySetInnerHTML.
 */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
