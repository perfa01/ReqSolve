# Public web form

Settings → **Public web form**. A no-login page where anyone can submit a request that becomes
a ticket on the "Web form" channel.

<div class="screenshot"><span><strong>Screenshot:</strong> the public web form settings, and the live form.</span></div>

## Enabling & sharing

Turn **Enable the public form** on. ReqSolve then shows the **public link** (it lives at `/form`).
Share that link, embed it, or link it from your website. While disabled, the page returns "not
available".

## Configuring the form

- **Title** and **intro text** shown at the top of the form.
- **Confirmation message** shown after a successful submission.
- **Show the help-topic chooser** — let submitters pick a [help topic](/admin/help-topics),
  which routes the ticket and sets its priority.
- Active [custom fields](/admin/custom-fields) marked "show on form" also appear and are
  captured onto the ticket.

## What submitters provide

Name, email, subject and message (plus any shown help topic / custom fields). On submit, ReqSolve
creates a Web-form ticket, runs [routing rules](/admin/routing-rules), and (if enabled) sends
the autoresponder.

<div class="ai-note"><strong>Built-in abuse protection.</strong> The form is rate-limited per visitor and includes a hidden honeypot to silently drop spam bots. It never reveals the internal ticket ID back to the public.</div>
