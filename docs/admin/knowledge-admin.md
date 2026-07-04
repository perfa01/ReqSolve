# Knowledge base administration

The knowledge base is managed from **Knowledge** in the sidebar. Anyone with the "create & edit
knowledge" permission can maintain it; "approve / correct knowledge" governs approvals and
corrections.

<div class="screenshot"><span><strong>Screenshot:</strong> the knowledge base in management view.</span></div>

## Entries & categories

- **Create / edit / delete** entries with a title, **category** and body.
- Categories are free-form labels; the chips above the list filter by category.
- Entries can be marked **outdated** to retire them from suggestions without deleting.

## Versions

Every edit creates a new **version**. Open an entry to see its version history, so you can track
how an answer evolved.

## AI-improve

Use **Improve with AI** while editing to clean up an entry's title, category and wording. You
review the result before saving (AI never overwrites silently).

## Approval workflow (optional)

If **"Require approval for new knowledge"** is enabled in [AI settings](/admin/ai-settings),
new entries are created **pending** and aren't used by AI suggestions until approved. Pending
entries show a badge and an **Approve** action (needs the approve permission).

## Flow diagrams

When an article's content is a multi-step procedure, ReqSolve automatically adds an AI-drawn **flow
diagram** on save, covered under [Knowledge base → Flow diagrams](/using/knowledge-base). Diagrams
are always generated with **Claude** from the article's own text and require the **Anthropic API
key** (Admin · AI settings) — regardless of which provider is selected for solution suggestions.
Without an Anthropic key (e.g. a Copilot-only setup), articles save without a diagram.

::: info
Search across the knowledge base matches titles **and** bodies, and uses AI similarity for
related (non-exact) matches when the embeddings service is available. This semantic search uses
the local embeddings model.
:::

## Usage statistics

Admin → **Knowledge usage** shows which articles actually carry the load. For every article that's
been surfaced as a suggestion and rated, it lists how often it was **helpful** versus how often it
**didn't help** (not helpful / not applicable), with overall totals — articles rated, total ratings,
and the overall **helpful rate**. The list is built entirely from the feedback agents leave on
suggestions (no new tracking), is **department-scoped** to your teams, and is the companion to
[Knowledge gaps](/admin/ai-settings#knowledge-gaps): gaps show where the KB came up empty, usage
shows which existing articles work and which keep missing the mark and may need a rewrite.
