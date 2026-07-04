# Canned responses (management)

Settings → **Canned responses**. Create and manage the reusable replies your team inserts while
answering tickets. (For the agent's-eye view, see [Canned responses](/using/canned-responses).)

<div class="screenshot"><span><strong>Screenshot:</strong> the canned responses manager.</span></div>

## Create / edit

Each canned response has:

- **Title** — how agents find it in the picker.
- **Body** — the message text, which can include **variables** that ReqSolve fills in on insert:
  - <code v-pre>{{requester.name}}</code> — the requester's name
  - <code v-pre>{{requester.email}}</code> — the requester's email address
  - <code v-pre>{{ticket.id}}</code> — the ticket ID
  - <code v-pre>{{ticket.subject}}</code> — the ticket's subject
  - <code v-pre>{{agent.name}}</code> — the inserting agent's name
  - <code v-pre>{{agent.signature}}</code> — the inserting agent's signature
- **Team scope** — optionally limit a canned response to a specific team, so each team sees only
  its own. Leave unscoped to make it available to everyone.

Agents insert these from the reply composer and can edit the text before sending.
