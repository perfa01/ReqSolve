// Strips quoted history/signatures from inbound email replies so a ticket comment
// shows only what the sender newly wrote. Prefers structural HTML removal, with
// conservative plain-text heuristics as a fallback (never returns empty).
import { convert } from 'html-to-text';

/**
 * CSS selectors for the containers mail clients wrap quoted history in. Removing
 * these from the HTML part is far more reliable than text heuristics, because
 * it's structural. Covers Gmail, Apple Mail, Outlook (web + desktop),
 * Thunderbird, Yahoo and the generic <blockquote>.
 */
const QUOTE_SELECTORS = [
  'blockquote',
  '.gmail_quote',
  '.gmail_extra',
  '.gmail_attr',
  '.moz-cite-prefix', // Thunderbird attribution
  '.moz-signature',
  '#divRplyFwdMsg', // Outlook web reply/forward header
  '#appendonsend',
  '#appendonreply',
  '[id^="x_divRplyFwdMsg"]', // Outlook with x_ prefixing
  '.OutlookMessageHeader',
  '.yahoo_quoted',
  '.protonmail_quote',
  '#ms-outlook-mobile-signature',
];

/**
 * Extracts just the newly written reply from an email, preferring the HTML part
 * (structural quote removal) and falling back to the plain-text heuristics.
 * Always safe: if structural stripping yields nothing, it keeps the original.
 */
export function extractReplyText(msg: { text?: string | null; html?: string | null }): string {
  if (msg.html && msg.html.trim()) {
    try {
      const cleaned = convert(msg.html, {
        wordwrap: false,
        selectors: [
          { selector: 'a', options: { ignoreHref: true } },
          { selector: 'img', format: 'skip' },
          ...QUOTE_SELECTORS.map((selector) => ({ selector, format: 'skip' as const })),
        ],
      }).trim();
      // A sibling attribution line ("On … wrote:") or signature can survive
      // outside the quote container — the text pass mops those up.
      const finalText = stripQuotedReply(cleaned);
      if (finalText.trim()) return finalText;
    } catch {
      /* fall through to text */
    }
  }
  return stripQuotedReply(msg.text ?? '');
}

/**
 * Plain-text fallback trimmer. Handles the common top-posted shape across clients
 * and languages: a new message, then an attribution line ("On … wrote:",
 * German "… schrieb am … um …:" / "Am … Uhr schrieb …"), then ">"-quoted
 * history and/or a forwarded header block. Conservative — if it can't find a
 * clear cut, it returns the original so nothing is ever lost.
 */

// Attribution lines that introduce a quoted reply (EN/DE/FR/ES + Outlook/dividers).
// Whole-line attribution headers. The "Name <email> schrieb/wrote" forms are
// handled by INLINE_ATTRIBUTION instead (it finds the exact name boundary, so it
// also works when the new text shares the line with the attribution).
const QUOTE_HEADERS: RegExp[] = [
  /^>*\s*On\b.+\bwrote:\s*$/i, // On Mon, 1 Jan 2026 …, X <x@y> wrote:
  /^>*\s*Am\b.+\bschrieb\b.+:\s*$/i, // Am 01.01.2026 um 10:00 schrieb X:
  /^>*\s*Am\b.+\bUhr\s+schrieb\b.*$/i, // Am Sa., 27. Juni 2026 um 01:56 Uhr schrieb X <  (may wrap)
  /^>*\s*Le\b.+\ba écrit\s*:\s*$/i, // French
  /^>*\s*El\b.+\bescribió:\s*$/i, // Spanish
  /^\s*-{2,}\s*(Original Message|Ursprüngliche Nachricht)\s*-{2,}\s*$/i,
  /^\s*_{5,}\s*$/, // Outlook underscore divider before the quoted header block
];

// Outlook-style forwarded header block ("From:/Von:" followed soon by Sent/To/…).
const FWD_FIELD = /^>*\s*(From|Von|Sent|Gesendet|To|An|Subject|Betreff|Cc):/i;

// Inline attribution that shares a line with the new text:
// "<new text> Firstname [Last…] <addr@host> schrieb|wrote". The capitalised name
// run right before the address lets us cut off only the quote part. The run
// starts with a capital then allows up to 3 further words of any case (so
// "Support inbox", "Mail Delivery Subsystem", "Erika Maria Mustermann" all
// match) immediately before the <address> … schrieb/wrote.
const INLINE_ATTRIBUTION =
  /[A-ZÄÖÜ][\wÀ-ÿ.'’-]*(?:[ \t]+[\wÀ-ÿ.'’-]+){0,3}[ \t]*<[^>\n]+@[^>\n]+>[ \t]*(?:schrieb|wrote)\b/;

// Sentence-punctuation boundary right before an inline attribution: cut after the
// "?"/"!"/"." so "Was? Support inbox <…> schrieb am …:" keeps just "Was?".
const PUNCT_BEFORE_ATTRIBUTION =
  /[.!?](?=\s+\S[^\n]*<[^>\n]+@[^>\n]+>[^\n]*(?:schrieb|wrote))/i;

/** Plain-text reply trimmer (see block comment above): cuts at the first attribution/quote boundary. */
export function stripQuotedReply(raw: string): string {
  if (!raw) return raw;
  const text = raw.replace(/\r\n/g, '\n');
  const lines = text.split('\n');

  // 1) Cut at the first attribution / forwarded-header line.
  let cut = text.length;
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    const header =
      QUOTE_HEADERS.some((re) => re.test(l)) ||
      (/^>*\s*(From|Von):/i.test(l) && lines.slice(i + 1, i + 5).some((x) => FWD_FIELD.test(x.trim())));
    if (header) {
      cut = offset;
      break;
    }
    offset += lines[i].length + 1;
  }

  // 2) Cut at an inline attribution sharing a line with the new text — at the
  //    sender-name run, or just after the sentence punctuation before it.
  const inline = text.match(INLINE_ATTRIBUTION);
  if (inline && inline.index !== undefined && inline.index < cut) cut = inline.index;
  const punct = text.match(PUNCT_BEFORE_ATTRIBUTION);
  if (punct && punct.index !== undefined && punct.index + 1 < cut) cut = punct.index + 1;

  let kept = text.slice(0, cut).split('\n');
  // Drop trailing blank lines, quoted lines, and divider remnants (e.g. an <hr>
  // rendered as dashes, or the "____" before an Outlook quote header).
  const isJunkTail = (l: string) => {
    const t = l.trim();
    return t === '' || l.trimStart().startsWith('>') || /^[-_=*]{2,}$/.test(t);
  };
  while (kept.length && isJunkTail(kept[kept.length - 1])) kept.pop();
  // Strip a trailing signature block (the "-- " delimiter).
  const sig = kept.findIndex((l) => l.trim() === '--' || l.trimEnd() === '--');
  if (sig !== -1) kept = kept.slice(0, sig);

  const out = kept.join('\n').trim();
  // Never return empty (e.g. a reply that's purely a quote) — keep the original.
  return out || raw.trim();
}
