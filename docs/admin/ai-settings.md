# AI settings

Settings → **AI settings**. This is where you turn ReqSolve's AI on and tune it. Until a provider
is chosen and a key is added, all AI features are off.

<div class="screenshot"><span><strong>Screenshot:</strong> the AI settings page with the provider picker, key field and feature toggles.</span></div>

## Choosing your AI provider

ReqSolve is provider-agnostic: **you pick one provider and enter one API key, and that provider
powers every AI feature** — solution suggestions, note clean-up, priority and request (Antrag)
detection, natural-language routing, and thread/dashboard summaries. Switching provider is a single
choice; nothing else in ReqSolve changes.

Choose the provider under **AI provider**. The list is grouped so you can pick on **data-residency
or geopolitical grounds** — each entry shows the provider's primary region.

| Provider | Region | Notes |
| --- | --- | --- |
| **Anthropic (Claude)** | USA | Default. Native Claude API. |
| **OpenAI (GPT)** | USA | |
| **Google Gemini** | USA | via the OpenAI-compatible endpoint |
| **Mistral AI** | EU (France) | EU-based option |
| **Azure OpenAI** | Configurable | Enter your deployment's base URL |
| **Groq** | USA | |
| **xAI (Grok)** | USA | |
| **DeepSeek** | China | |
| **OpenRouter** | Aggregator | routes to many models |
| **Together AI** | USA | |
| **Ollama (self-hosted)** | Self-hosted | runs on your own server, no API key |
| **Custom (OpenAI-compatible)** | Self-defined | any endpoint that speaks the OpenAI API |
| **Microsoft 365 Copilot** | Microsoft 365 tenant | experimental; see below |

Every provider except Anthropic (native) and Microsoft 365 Copilot is called through the shared
**OpenAI-compatible** protocol, so a single, well-tested path covers the whole list.

<div class="ai-note"><strong>Embeddings stay local.</strong> The provider choice above governs text generation only. Knowledge-base <strong>embeddings</strong> always use the local <strong>BGE-M3</strong> model in your deployment, regardless of the selected provider.</div>

## Adding the API key

Paste the selected provider's API key into the **API key** field and save. The key is stored
server-side **encrypted at rest** and is **never shown back** in the UI or sent to the browser.
Use **Test** to make a tiny live call and confirm it works.

<div class="ai-note"><strong>Requires <code>ENCRYPTION_KEY</code>.</strong> Saving the API key (and the Copilot client secret) needs the server-side <code>ENCRYPTION_KEY</code> to be set. Until it is, ReqSolve refuses to store the secret and shows a clear error rather than keeping it in plaintext. Generate one with <code>openssl rand -base64 32</code>.</div>

<div class="ai-note"><strong>Keep your key safe.</strong> Treat it like a password. If it's ever exposed, rotate it with your provider and paste the new one here.</div>

## Model & endpoint

Under **Model & endpoint** you can:

- **Model** — override the model id ReqSolve uses; leave blank to use the provider's sensible
  default (e.g. `claude-sonnet-5`, `gpt-4o`, `mistral-large-latest`). This lets you adopt a new
  model without a code change.
- **Base URL** — for **Azure OpenAI**, **Ollama** and **Custom** providers you must supply the
  OpenAI-compatible endpoint (your Azure deployment URL, your Ollama server, or your own gateway).
  Other providers use their documented endpoint automatically.

Switching provider resets the model and base URL back to that provider's defaults, so you can start
clean and override only if you need to.

<div class="ai-note"><strong>Self-hosted (Ollama) needs no key.</strong> When you pick Ollama, the API-key card disappears — just point the base URL at your server. Everything runs locally.</div>

## Microsoft 365 Copilot (experimental)

<div class="ai-note"><strong>Experimental.</strong> The Microsoft 365 Copilot option is <strong>delegated and per-user</strong> and depends on Microsoft's Copilot API, which is still evolving and may change. It backs <strong>solution suggestions only</strong>; the other AI features run on the API key of a conventional provider. Prefer one of the direct providers above unless you specifically want suggestions to run inside your Microsoft 365 tenant.</div>

Copilot uses your organization's existing Microsoft 365 Copilot, so Microsoft-centric customers can
run suggestions on AI they already pay for.

### Setting up Microsoft 365 Copilot (Entra ID)

Copilot uses Microsoft Entra ID (Azure AD) with **delegated** permissions — not a pasted key.
ReqSolve calls Copilot **on behalf of the signed-in agent**, under their identity and license.

1. In **Entra admin center → App registrations**, register a new app.
2. Add a **Web redirect URI**: `https://<your-reqsolve-host>/api/ai/copilot/callback`.
3. Add the **delegated Microsoft 365 Copilot** permission and **grant admin consent** for your
   tenant.
4. Create a **client secret**.
5. In ReqSolve's AI settings, choose **Microsoft 365 Copilot**, paste the **Directory (tenant) ID**,
   **Application (client) ID** and **client secret**, and save. The secret is stored encrypted
   and never shown again.
6. Click **Connect Microsoft account** to grant consent and link your account, then **Test
   connection**.

Each agent who should get Copilot-generated suggestions connects their **own** Microsoft account
the same way, and must hold a **Microsoft 365 Copilot license**. Agents without a connection (or
license) fall back to non-AI suggestions.

<div class="ai-note"><strong>Copilot backs suggestions only.</strong> When Microsoft 365 Copilot is the selected provider, the other AI features (note clean-up, priority and request detection, routing, summaries) still run on the <strong>Anthropic API key</strong> entered in the API-key field above. Enter one there so those features stay available.</div>

<div class="ai-note"><strong>Where your data goes.</strong> With Copilot selected, the suggestion request — the ticket text and the knowledge ReqSolve sends — is processed in <strong>your Microsoft 365 tenant (Microsoft cloud)</strong> under the signed-in user, which differs from a fully self-hosted/on-prem option. Choose the provider that fits your data-residency needs.</div>

::: warning Department isolation is preserved
ReqSolve enforces its department boundary **before** anything reaches the AI: only the
department-scoped knowledge for the ticket's team is ever sent, with either provider. With
Copilot, ReqSolve additionally instructs the model to answer **only** from that supplied knowledge
and not from other Microsoft 365 content — so a suggestion can't pull in another department's or
the wider tenant's data. See [Department isolation](/admin/department-isolation).
:::

## Per-feature toggles

Turn individual AI features on or off:

- **Suggestions** — solution suggestions on tickets, drawn from the knowledge base.
- **Note clean-up** — the "improve grammar & tone" action on replies/notes.
- **Priority detection** — the "Detect priority" action.
- **Routing** — using your [plain-language rules](/admin/routing-rules) to route new tickets by
  meaning.
- **Request (Antrag) detection** — detect Ticket vs Antrag on new tickets and pre-fill an
  Antrag's structured fields.
- **Thread summary** — the one-click summary of a long ticket thread. This toggle also controls
  the **AI brief** shown on the dashboard; turning it off removes both.

## The AI suggestions card (tuning & knowledge-base options)

The tuning controls below live on their **own settings card**: Settings → **AI suggestions**
(next to AI settings in the AI group of the settings hub) — not on the AI settings page itself.

### Suggestion tuning

- **Similarity threshold** — suggestions below this confidence are hidden. Raise it for fewer,
  higher-quality matches; lower it to see more.
- **Show match %** — whether agents see the confidence number on each suggestion.

### Model & knowledge-base options

- **Model override** — optionally pin a specific model for the heavier AI tasks; leave blank to
  use the default.
- **Use embeddings (semantic search)** — when on, knowledge retrieval and "find related"
  search use the embeddings service. When off, retrieval falls back to keyword/text search.
- **Require approval for new knowledge** — new knowledge entries stay *pending* and aren't used
  by the AI until an authorized agent approves them.
- **Knowledge expiry (days)** — exclude entries not updated within this many days from AI
  retrieval (0 = never expire).

::: info
ReqSolve uses your **selected provider** for text generation and a local **BGE-M3** embedding model
for similarity. The embeddings service is part of your deployment;
semantic features degrade gracefully to keyword search if it isn't reachable.
:::

## Knowledge gaps

Admin → **Knowledge gaps** lists tickets where the AI's knowledge-base suggestion didn't help —
agents marked it *not helpful* or *not applicable*. These are your best candidates for new
articles. The list is department-scoped (you see gaps for your teams) and each row links to the
ticket. Use it to decide what to add to the knowledge base.
