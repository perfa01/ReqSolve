# General, logo & locale

Settings → **General**. Instance identity and formatting defaults.

<div class="screenshot"><span><strong>Screenshot:</strong> the General settings page.</span></div>

## Identity

- **Instance name** — shown in the sidebar wordmark and used in email templates as
  <code v-pre>{{instance_name}}</code>.
- **Logo** — upload a small image (PNG, JPEG, GIF, WebP or SVG, under 512 KB) shown in the
  sidebar in place of the built-in mark; remove it to revert. SVGs are sanitized on upload
  (scripts and external references are stripped).
- **Ticket ID prefix** — new tickets are numbered `PREFIX-1001` (e.g. `REQ-1042`). Existing IDs
  are unchanged.

## Formatting

- **Timezone** — IANA timezone (e.g. `Europe/Berlin`) used for SLA/business-hours math; blank
  means UTC. Set it explicitly so business-hours calculations match your organization's clock.
- **Date format** and **locale** — control how dates and times are displayed (e.g. `en-GB`,
  `de-DE`); blank locale uses the browser default.

## Attachments policy

Also under General (or Attachments):

- **Maximum upload size** (MB).
- **Blocked file types** — extensions that can't be uploaded, entered as **chips** (type an
  extension and press Enter, or pick a common risky one from the suggestions below the field) so
  there's no comma-separated typing to get wrong. Script-capable types (**SVG, HTML** and similar)
  are always blocked, in addition to your list, because they can run scripts in the browser;
  uploaded files are also served as downloads (never rendered inline).

## Security

- **Session length** — how long a sign-in stays valid.
- **Sign-in rate limits** — how many attempts are allowed within a window, to slow brute-force
  attempts.
