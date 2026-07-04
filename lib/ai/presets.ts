/**
 * LLM provider catalog. Plain data (NOT server-only) so both the settings API
 * and the admin UI can read it. Secrets never live here — only the public shape
 * of each provider: its OpenAI-compatible base URL and a sensible default model.
 *
 * Every provider except Anthropic (native SDK) and Microsoft 365 Copilot
 * (delegated Graph API) speaks the OpenAI /chat/completions protocol, so one
 * client covers them all — the customer enters ONE key for ONE provider and
 * every AI feature runs on it. Ollama embeddings are the only piece that stays
 * local regardless of this choice.
 */

export type ProviderId =
  | 'anthropic'
  | 'openai'
  | 'azure'
  | 'gemini'
  | 'mistral'
  | 'groq'
  | 'xai'
  | 'deepseek'
  | 'openrouter'
  | 'together'
  | 'ollama'
  | 'custom'
  | 'copilot';

export interface ProviderPreset {
  id: ProviderId;
  label: string;
  /** How the provider is called under the hood. */
  kind: 'anthropic' | 'openai' | 'copilot';
  /** OpenAI-compatible base URL (openai-kind only). Empty when the admin must supply it. */
  baseUrl: string;
  /** Default model id; the admin can override. Empty when it must be chosen (e.g. Azure deployment). */
  defaultModel: string;
  /** True when no API key is required (a local Ollama server). */
  keyless?: boolean;
  /** True when the admin must enter a base URL (self-hosted / Azure / custom). */
  needsBaseUrl?: boolean;
  /** Placeholder shown in the API-key field. */
  keyHint?: string;
  /** Where to get a key / docs, shown as a hint. */
  docsUrl?: string;
  /** Country/region of the provider's primary jurisdiction — surfaced so a customer can choose on data-residency / geopolitical grounds. */
  region?: string;
}

/**
 * The catalog, in display order. Model defaults reflect each provider's current
 * general-purpose model; all are overridable so a new model never needs a code
 * change. OpenAI-compatible base URLs are the providers' documented endpoints.
 */
export const PROVIDER_PRESETS: ProviderPreset[] = [
  { id: 'anthropic', label: 'Anthropic (Claude)', kind: 'anthropic', baseUrl: '', defaultModel: 'claude-sonnet-5', keyHint: 'sk-ant-…', docsUrl: 'https://console.anthropic.com/settings/keys', region: 'USA' },
  { id: 'openai', label: 'OpenAI (GPT)', kind: 'openai', baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o', keyHint: 'sk-…', docsUrl: 'https://platform.openai.com/api-keys', region: 'USA' },
  { id: 'gemini', label: 'Google Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.0-flash', keyHint: 'AIza…', docsUrl: 'https://aistudio.google.com/apikey', region: 'USA' },
  { id: 'mistral', label: 'Mistral AI', kind: 'openai', baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-large-latest', docsUrl: 'https://console.mistral.ai/api-keys', region: 'EU (France)' },
  { id: 'azure', label: 'Azure OpenAI', kind: 'openai', baseUrl: '', defaultModel: '', needsBaseUrl: true, docsUrl: 'https://learn.microsoft.com/azure/ai-services/openai', region: 'Configurable (Azure region)' },
  { id: 'groq', label: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile', keyHint: 'gsk_…', docsUrl: 'https://console.groq.com/keys', region: 'USA' },
  { id: 'xai', label: 'xAI (Grok)', kind: 'openai', baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-2-latest', keyHint: 'xai-…', docsUrl: 'https://console.x.ai', region: 'USA' },
  { id: 'deepseek', label: 'DeepSeek', kind: 'openai', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat', keyHint: 'sk-…', docsUrl: 'https://platform.deepseek.com/api_keys', region: 'China' },
  { id: 'openrouter', label: 'OpenRouter (any model)', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openai/gpt-4o', keyHint: 'sk-or-…', docsUrl: 'https://openrouter.ai/keys', region: 'Aggregator' },
  { id: 'together', label: 'Together AI', kind: 'openai', baseUrl: 'https://api.together.xyz/v1', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', docsUrl: 'https://api.together.ai/settings/api-keys', region: 'USA' },
  { id: 'ollama', label: 'Ollama (self-hosted)', kind: 'openai', baseUrl: 'http://localhost:11434/v1', defaultModel: 'llama3.1', keyless: true, needsBaseUrl: true, region: 'Self-hosted' },
  { id: 'custom', label: 'Custom (OpenAI-compatible)', kind: 'openai', baseUrl: '', defaultModel: '', needsBaseUrl: true, region: 'Self-defined' },
  { id: 'copilot', label: 'Microsoft 365 Copilot (experimental)', kind: 'copilot', baseUrl: '', defaultModel: '', region: 'Microsoft 365 tenant' },
];

const BY_ID = new Map(PROVIDER_PRESETS.map((p) => [p.id, p]));

/** Look up a preset (falls back to Anthropic for an unknown id). */
export function providerPreset(id: string | null | undefined): ProviderPreset {
  return (id && BY_ID.get(id as ProviderId)) || BY_ID.get('anthropic')!;
}

/** A valid provider id? */
export function isProviderId(v: unknown): v is ProviderId {
  return typeof v === 'string' && BY_ID.has(v as ProviderId);
}
