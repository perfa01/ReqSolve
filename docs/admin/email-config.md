# Email configuration

Settings → **Email**. Connect one or more mailboxes so inbound mail becomes tickets and replies
go back out from your real address.

<div class="screenshot"><span><strong>Screenshot:</strong> the email accounts list with an "Add mailbox" button.</span></div>

## Connection types

ReqSolve supports three ways to connect, chosen per mailbox:

- **IMAP / SMTP** — works with any provider. You enter the server details and credentials.
- **Gmail (OAuth)** — Gmail over an authorized OAuth token instead of a password (same IMAP/SMTP
  transport, Google's servers).
- **Gmail (API)** — Gmail over Google's HTTPS API (no IMAP), useful where IMAP is restricted.

::: info Gmail requires server-side Google credentials
Both Gmail options are available only once the server has Google OAuth credentials configured
(`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). Until then, the add-Gmail flow shows a
"not configured" panel with the **redirect URI** to register in Google Cloud, and suggests
connecting Gmail via IMAP/SMTP with an app password instead.
:::

## Fields

When adding or editing a mailbox you'll set:

- **Label** — a human name for the mailbox (e.g. "Support inbox").
- **Address** — the mailbox email address that requesters write to and that replies come from.
- **IMAP host / port / TLS** and **SMTP host / port / TLS** — the incoming and outgoing servers
  (Gmail defaults are filled in for the Gmail types).
- **Login & password** — the username and password. For Gmail/Microsoft with 2-factor auth,
  use an **app password**, not your normal one.
- **Route inbound to a team** — which team new tickets from this mailbox are assigned to.
- **Default priority** — the priority new tickets from this mailbox start with.
- **Enabled** — turn this mailbox on or off entirely (a disabled mailbox neither polls nor
  sends).
- **Poll for new mail** — a separate per-mailbox checkbox that controls only whether this
  mailbox is included in mail polling; a mailbox can stay enabled for sending while polling is
  off.

<div class="ai-note"><strong>Credentials are encrypted at rest.</strong> Mailbox passwords and OAuth tokens are stored encrypted and are never shown back to the browser. This requires the server-side <code>ENCRYPTION_KEY</code> to be set: until it is, ReqSolve refuses to save a mailbox (or its password) and shows a clear error rather than storing the secret in plaintext. Generate one with <code>openssl rand -base64 32</code> and keep it stable — see your <code>.env</code>.</div>

## Test & sync

- **Test connection** — verifies the settings can actually log in (and reports the real error
  if not, so you can fix host/port/credentials).
- **Sync now** — fetches new mail immediately instead of waiting for the next poll.

## How it behaves

Once connected and enabled, ReqSolve turns new mail into tickets routed to the chosen team and
sends agent replies threaded to the original conversation. Bounces and auto-replies are filtered
out. See [Email basics](/using/email-basics) for the agent's-eye view.

**Automatic polling** requires the server-side `EMAIL_POLL_SECONDS` interval (15 seconds or more)
to be set; the top of the Email settings page shows whether auto-poll is on and at what interval.
Without it, mail is fetched only when you click **Sync now**.

A reply always goes out through the ticket's **own** mailbox: its original source mailbox when
that is still enabled, otherwise a mailbox belonging to the ticket's team (or a global, team-less
mailbox). It never falls back to another team's mailbox — so if a team has no mailbox of its own
and no global mailbox exists, replying by email reports a clear error instead.
