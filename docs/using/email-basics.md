# Email basics (for agents)

Most teams run ReqSolve on top of a shared mailbox. Here's what that means day to day. (Setting
up the mailbox is an admin task — see [Email configuration](/admin/email-config).)

## How inbound email becomes a ticket

When someone emails your connected support address:

- ReqSolve creates a **new ticket** from that email — subject becomes the ticket subject, body
  becomes the first message, and any attachments are saved on the ticket.
- The sender becomes the **requester** (captured automatically into your user directory).
- The ticket is routed to the team configured for that mailbox, with its default priority.

Automated bounce-backs and auto-replies (out-of-office, mailer-daemon, etc.) are detected and
**not** turned into tickets, so your inbox stays clean.

## How replies thread

When you send a **reply** from a ticket, ReqSolve emails it to the requester from the connected
mailbox. When they answer, ReqSolve matches their response back to the **same ticket** and adds it
to the conversation — it doesn't open a duplicate.

To keep replies readable, ReqSolve **strips the quoted history** from incoming messages, showing
just what the person newly wrote. (An admin can turn this off.)

<div class="screenshot"><span><strong>Screenshot:</strong> an email reply threaded into an existing ticket's conversation.</span></div>

## Acknowledgements

Your workspace may send an automatic **"we received your request"** email when a ticket is
opened, and a note when it's resolved. These are controlled by admins via
[Email templates](/admin/email-templates) and are off until enabled.
