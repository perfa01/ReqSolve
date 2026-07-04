# Canned responses

Canned responses are reusable, pre-written replies — perfect for answers you send often
("We've received your request…", "Here's how to reset your password…").

## Inserting a canned response

While composing a reply, open the canned-response picker, choose one, and ReqSolve drops its text
into the composer. Edit it as needed before sending — a canned response is a starting point,
not a locked message.

<div class="screenshot"><span><strong>Screenshot:</strong> choosing a canned response in the reply composer.</span></div>

## Variables

Canned responses can contain **variables** that ReqSolve fills in automatically when you insert
them, so the message is personalized:

| Variable | Becomes |
| --- | --- |
| <code v-pre>{{requester.name}}</code> | The requester's name |
| <code v-pre>{{ticket.id}}</code> | The ticket's ID (e.g. REQ-1042) |
| <code v-pre>{{agent.name}}</code> | Your name |

The available variables are shown when you create or edit a canned response. Type the variable
exactly (including the double braces) and it's replaced on insert.

::: info
Admins create and manage canned responses, and can scope them to a specific team — see
[Canned responses management](/admin/canned-responses).
:::
