# Email templates & autoresponders

Settings → **Email templates**. Automatic emails ReqSolve can send to requesters. Each is **off
until you enable it**, so turning the feature on never surprises your customers.

<div class="screenshot"><span><strong>Screenshot:</strong> the email templates editor with enable switches.</span></div>

## Available templates

- **New-ticket autoresponder** — a "we received your request" acknowledgement when a ticket is
  opened.
- **Ticket-resolved notice** — a message when a ticket moves into a resolved/closed status.

## Editing a template

Each template has an **enable** switch, a **subject** and a **body**, with variables you can use:

- <code v-pre>{{ticket_id}}</code>, <code v-pre>{{subject}}</code>, <code v-pre>{{requester_name}}</code>, <code v-pre>{{instance_name}}</code>

Edit the wording, flip it on, and save.

## When they send

- The new-ticket autoresponder fires for email-created tickets out of the box; with
  **Auto-acknowledge** (see [Ticket automation](/admin/ticket-automation)) it also fires for
  other channels.
- Both require a **sending mailbox** to be configured under [Email](/admin/email-config).

::: info
Sending uses your connected mailbox. With no mailbox set up, templates stay dormant even if
enabled.
:::
