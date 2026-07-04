# AI instructions & routing rules

Reachable from **Give AI instructions** in the sidebar. The screen is an **overview of your
routing rules** — each rule is a card showing what it matches and what it does. You add rules in
plain language and edit any of them directly afterwards.

<div class="screenshot"><span><strong>Screenshot:</strong> the routing-rules overview, with a card per rule.</span></div>

## Adding a rule in plain language

Click **Add rule** to open a short chat. Describe what should happen, e.g. *"If a message is
about invoices or billing, send it to the Finance team and set priority to High."* ReqSolve turns
your instruction into a rule with conditions and actions (route to a team, assign, set priority,
add a tag); confirm it with **Save rule** and it appears on the overview. The chat is just for
creating a rule — it doesn't keep a history.

When the **routing** AI feature is enabled (see [AI settings](/admin/ai-settings)), new tickets
are matched to your rules by **meaning** — so "my laptop won't turn on" can match a hardware
rule even without the exact keyword. Without AI, rules match on the trigger keywords/channel.

Use the **Routes to** filter above the list to see, for any one agent or team, exactly which
rules assign or route tickets to them.

## Editing a rule

Click any rule card to open it in an editor, where you change it directly — no need to re-describe
it in the chat. You can edit:

- the **name** and the **trigger** (a short "when" description, plus optional keywords and
  channels it's limited to);
- the **actions**: who it **assigns to** (e.g. change the person), which **team** it routes to,
  the **priority** it sets, and any **tags** it adds.

A rule needs at least one action. Use the **Enabled** switch (on the card or in the editor) to
turn a rule on or off without deleting it, and the trash icon to remove one.

Rules run automatically on new tickets and the outcome is recorded on the ticket timeline.
You can also re-run rules on an existing ticket from its detail view.

::: info
If no rule sets a priority and AI priority detection is on, ReqSolve falls back to detecting a
sensible priority from the ticket content.
:::
