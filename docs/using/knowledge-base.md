# Knowledge base

The knowledge base is ReqSolve's **solution memory**. It powers the AI suggestions you see on
tickets, and it's a reference your whole team can search. Answers come only from here — ReqSolve
never invents them.

Open it from **Knowledge** in the sidebar.

<div class="screenshot"><span><strong>Screenshot:</strong> the knowledge base with category chips and the search box.</span></div>

::: info Department-scoped
You only ever see, search and save knowledge for the **departments you belong to** — searching,
AI retrieval and duplicate checks never reach another team's articles. A new article you save
belongs to its source ticket's department (or your own). See
[Department isolation](/admin/department-isolation).
:::

## Reading an article

Click any article to open it in a **read view** — the full text is formatted for reading, with
its diagram and images shown inline, so you can look things up at a glance. Use the **Edit**
button there when you want to change it. (The pencil icon on a card jumps straight to editing.)

## Flow diagrams

When you save an article whose content is a **multi-step procedure or decision flow**, ReqSolve
automatically adds a **flow diagram** that visualizes it — you don't have to ask. The AI decides
whether a diagram actually helps: prose, definitions and FAQs get none. The diagram is shown
inline with the article everywhere it appears (the read view and a ticket's suggested article),
and it's kept in sync — when you edit the content, it's redrawn on save.

::: tip Note
Diagrams are drawn by the configured AI provider from the article's own text, so they need
**AI settings** to be configured, and they only ever reflect what's in the article — never steps
it doesn't describe. If AI isn't configured, articles simply save without a diagram.
:::

## Searching

Use the search box to find articles. Search looks at the **title and the full body** of each
article, and uses AI similarity so it also finds **close, non-exact matches** (related wording,
synonyms) — not just exact keywords. Filter by **category** with the chips above the list.

::: info
The "find related, not just exact" matching uses the embeddings service. If it isn't running,
search still works using keyword and text matching.
:::

## Teaching ReqSolve a solution from a ticket

When you've solved something worth reusing, save it as knowledge:

1. Write or clean up the answer (the AI **improve** action helps — it keeps your article in its
   original language and never translates it).
2. Use **Save as solution** to turn it into a knowledge entry.
3. ReqSolve checks for near-duplicates so you don't create the same article twice.

New entries are embedded automatically, so they immediately start showing up as suggestions on
matching tickets.
