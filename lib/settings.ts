/** Typed settings store backed by the `settings` table. Server-only. */

import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { settings } from './db/schema';
import { decryptSecret, encryptSecret } from './crypto';

/** Reads a settings row by key, returning its JSON value (typed) or null. */
export async function getSetting<T = unknown>(key: string): Promise<T | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row ? (row.value as T) : null;
}

/** Upserts a settings value under the given key. */
export async function setSetting(key: string, value: unknown): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Removes a settings row by key. */
export async function deleteSetting(key: string): Promise<void> {
  await db.delete(settings).where(eq(settings.key, key));
}

/** Per-feature on/off toggles for the AI-assisted ticket actions. */
export interface AIFeatureFlags {
  suggestions: boolean;
  cleanup: boolean;
  priority: boolean;
  routing: boolean;
  /** Detect Ticket vs Antrag on creation and pre-fill an Antrag's structured fields. */
  requests: boolean;
  /** One-click summary of a long ticket thread. */
  summary: boolean;
}

/** Tuning knobs for AI/KB behavior (model, embeddings, KB approval/expiry). */
export interface AIExtras {
  modelOverride: string | null; // overrides the "smart" model id when set
  embeddingsEnabled: boolean; // when false, KB search is lexical-only
  kbApprovalRequired: boolean; // new KB entries must be approved before use
  kbExpiryDays: number; // 0 = never; entries older than this are excluded from search
}

/** Which AI provider backs every AI feature (one key, one provider). */
export type AIProvider =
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

/**
 * Microsoft 365 Copilot (Entra ID) configuration. The admin registers ReqSolve as an
 * app in their Entra tenant; ReqSolve calls the Copilot Chat API on behalf of the
 * signed-in user with a delegated token. `clientSecret` is encrypted at rest and
 * never returned to the client.
 */
export interface CopilotConfig {
  tenantId: string | null;
  clientId: string | null;
  clientSecret: string | null; // decrypted for server use
  scope: string | null; // delegated scope override (default: Graph .default + offline_access)
  apiBase: string | null; // Graph base override (default: https://graph.microsoft.com/beta)
}

/** Resolved AI configuration returned to server callers (secrets decrypted). */
export interface AISettings {
  /** The selected provider's API key — powers every AI feature. */
  apiKey: string | null;
  /** Selected AI provider (Anthropic native, an OpenAI-compatible provider, or Copilot). */
  provider: AIProvider;
  /** Model id override; empty ⇒ the provider preset's default model. */
  model: string | null;
  /** OpenAI-compatible base URL override (Azure / Ollama / custom); empty ⇒ preset default. */
  baseUrl: string | null;
  copilot: CopilotConfig;
  features: AIFeatureFlags;
  extras: AIExtras;
}

const DEFAULT_FEATURES: AIFeatureFlags = { suggestions: true, cleanup: true, priority: true, routing: true, requests: true, summary: true };
const DEFAULT_EXTRAS: AIExtras = { modelOverride: null, embeddingsEnabled: true, kbApprovalRequired: false, kbExpiryDays: 0 };

interface StoredCopilot {
  tenantId?: string | null;
  clientId?: string | null;
  clientSecret?: string | null; // encrypted at rest
  scope?: string | null;
  apiBase?: string | null;
}
interface StoredAI {
  apiKey?: string | null;
  provider?: AIProvider;
  model?: string | null;
  baseUrl?: string | null;
  copilot?: StoredCopilot;
  features?: Partial<AIFeatureFlags>;
  extras?: Partial<AIExtras>;
}

const PROVIDER_IDS: AIProvider[] = ['anthropic','openai','azure','gemini','mistral','groq','xai','deepseek','openrouter','together','ollama','custom','copilot'];

/** True when the Entra app registration is fully configured (regardless of provider selection). */
export function copilotConfigured(c: CopilotConfig): boolean {
  return !!(c.tenantId && c.clientId && c.clientSecret);
}

/** Resolves AI config: DB settings take precedence, env is the fallback. Secrets decrypted. */
export async function getAISettings(): Promise<AISettings> {
  const stored = (await getSetting<StoredAI>('ai')) ?? {};
  // Decrypt the stored key (legacy plaintext passes through); env is the fallback.
  const apiKey = decryptSecret(stored.apiKey) || process.env.ANTHROPIC_API_KEY || null;
  const c = stored.copilot ?? {};
  const copilot: CopilotConfig = {
    tenantId: (c.tenantId && c.tenantId.trim()) || process.env.COPILOT_TENANT_ID || null,
    clientId: (c.clientId && c.clientId.trim()) || process.env.COPILOT_CLIENT_ID || null,
    clientSecret: decryptSecret(c.clientSecret) || process.env.COPILOT_CLIENT_SECRET || null,
    scope: (c.scope && c.scope.trim()) || process.env.COPILOT_SCOPE || null,
    apiBase: (c.apiBase && c.apiBase.trim()) || process.env.COPILOT_API_BASE || null,
  };
  const provider: AIProvider = stored.provider && PROVIDER_IDS.includes(stored.provider) ? stored.provider : 'anthropic';
  return {
    apiKey,
    provider,
    model: (stored.model && stored.model.trim()) || process.env.AI_MODEL || null,
    baseUrl: (stored.baseUrl && stored.baseUrl.trim()) || process.env.AI_BASE_URL || null,
    copilot,
    features: { ...DEFAULT_FEATURES, ...(stored.features ?? {}) },
    extras: { ...DEFAULT_EXTRAS, ...(stored.extras ?? {}) },
  };
}

/** Patches the stored AI settings; only provided fields change, secrets re-encrypted. */
export async function saveAISettings(patch: {
  apiKey?: string | null;
  provider?: AIProvider;
  model?: string | null;
  baseUrl?: string | null;
  copilot?: Partial<{ tenantId: string | null; clientId: string | null; clientSecret: string | null; scope: string | null; apiBase: string | null }>;
  features?: Partial<AIFeatureFlags>;
  extras?: Partial<AIExtras>;
}): Promise<void> {
  const stored = (await getSetting<StoredAI>('ai')) ?? {};
  const next: StoredAI = { ...stored };
  // Store the provider key encrypted at rest (it's never returned to the client).
  if (patch.apiKey !== undefined) next.apiKey = patch.apiKey ? encryptSecret(patch.apiKey.trim()) : null;
  if (patch.provider !== undefined) next.provider = PROVIDER_IDS.includes(patch.provider) ? patch.provider : 'anthropic';
  if (patch.model !== undefined) next.model = patch.model ? patch.model.trim() : null;
  if (patch.baseUrl !== undefined) next.baseUrl = patch.baseUrl ? patch.baseUrl.trim() : null;
  if (patch.copilot !== undefined) {
    const cur: StoredCopilot = { ...(stored.copilot ?? {}) };
    const p = patch.copilot;
    if (p.tenantId !== undefined) cur.tenantId = p.tenantId ? p.tenantId.trim() : null;
    if (p.clientId !== undefined) cur.clientId = p.clientId ? p.clientId.trim() : null;
    // The client secret arrives in plaintext from the admin form; store it encrypted.
    if (p.clientSecret !== undefined) cur.clientSecret = p.clientSecret ? encryptSecret(p.clientSecret.trim()) : null;
    if (p.scope !== undefined) cur.scope = p.scope ? p.scope.trim() : null;
    if (p.apiBase !== undefined) cur.apiBase = p.apiBase ? p.apiBase.trim() : null;
    next.copilot = cur;
  }
  if (patch.features !== undefined) next.features = { ...DEFAULT_FEATURES, ...stored.features, ...patch.features };
  if (patch.extras !== undefined) next.extras = { ...DEFAULT_EXTRAS, ...stored.extras, ...patch.extras };
  await setSetting('ai', next);
}
