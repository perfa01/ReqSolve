/**
 * Admin AI configuration: provider, API key, Entra/Copilot app, feature toggles
 * and extras. Admin only; secrets are stored encrypted and never returned.
 */
import { z } from 'zod';
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { generate } from '@/lib/ai';
import { writeAudit } from '@/lib/audit';
import { isEncryptionConfigured } from '@/lib/crypto';
import { copilotConfigured, getAISettings, saveAISettings, type AIExtras, type AIFeatureFlags, type AIProvider } from '@/lib/settings';
import { isProviderId, providerPreset } from '@/lib/ai/presets';

const copilotSchema = z.object({
  tenantId: z.string().trim().max(100).nullable().optional(),
  clientId: z.string().trim().max(100).nullable().optional(),
  clientSecret: z.string().max(500).nullable().optional(), // plaintext from the admin; stored encrypted
  scope: z.string().trim().max(300).nullable().optional(),
  apiBase: z.string().trim().max(300).nullable().optional(),
});

// Save the API key, provider, Entra/Copilot config, and/or feature toggles (admin
// only). Secrets are stored server-side (encrypted) and never returned to the client.
export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const patch: {
    apiKey?: string | null;
    provider?: AIProvider;
    model?: string | null;
    baseUrl?: string | null;
    copilot?: z.infer<typeof copilotSchema>;
    features?: Partial<AIFeatureFlags>;
    extras?: Partial<AIExtras>;
  } = {};

  if (body.apiKey !== undefined) {
    if (body.apiKey !== null && typeof body.apiKey !== 'string') return error('Invalid API key.');
    patch.apiKey = body.apiKey ? String(body.apiKey).trim() : null;
  }
  if (body.provider !== undefined) {
    if (!isProviderId(body.provider)) return error('Invalid provider.');
    patch.provider = body.provider;
  }
  if (body.model !== undefined) {
    if (body.model !== null && typeof body.model !== 'string') return error('Invalid model.');
    patch.model = body.model ? String(body.model).trim().slice(0, 120) : null;
  }
  if (body.baseUrl !== undefined) {
    if (body.baseUrl !== null && typeof body.baseUrl !== 'string') return error('Invalid base URL.');
    const b = body.baseUrl ? String(body.baseUrl).trim().slice(0, 300) : null;
    if (b && !/^https?:\/\//i.test(b)) return error('Base URL must start with http:// or https://.');
    patch.baseUrl = b;
  }
  if (body.copilot !== undefined) {
    const parsed = copilotSchema.safeParse(body.copilot);
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid Copilot configuration.');
    patch.copilot = parsed.data;
  }
  if (body.features !== undefined && typeof body.features === 'object') {
    patch.features = body.features;
  }
  if (body.extras !== undefined && typeof body.extras === 'object') {
    const e = body.extras as Record<string, unknown>;
    const extras: Partial<AIExtras> = {};
    if (e.modelOverride !== undefined) extras.modelOverride = e.modelOverride ? String(e.modelOverride).trim().slice(0, 80) : null;
    if (e.embeddingsEnabled !== undefined) extras.embeddingsEnabled = !!e.embeddingsEnabled;
    if (e.kbApprovalRequired !== undefined) extras.kbApprovalRequired = !!e.kbApprovalRequired;
    if (e.kbExpiryDays !== undefined) extras.kbExpiryDays = Math.max(0, Math.min(3650, Number(e.kbExpiryDays) || 0));
    patch.extras = extras;
  }

  // Secrets are encrypted at rest — refuse to store them without a key (M3).
  const storingSecret = !!patch.apiKey || !!patch.copilot?.clientSecret;
  if (storingSecret && !isEncryptionConfigured()) {
    return error('Set ENCRYPTION_KEY before saving secrets (API key / client secret). See .env.example.', 503);
  }

  await saveAISettings(patch);
  // Audit the config change — record WHICH areas changed, never the secret values.
  await writeAudit({
    actorId: auth.id,
    action: 'ai.settings',
    target: patch.provider ?? undefined,
    after: {
      provider: patch.provider,
      apiKeyChanged: patch.apiKey !== undefined ? true : undefined,
      copilotChanged: patch.copilot !== undefined ? true : undefined,
      features: patch.features,
      extras: patch.extras,
    },
  });
  const ai = await getAISettings();
  const preset = providerPreset(ai.provider);
  return json({
    configured: !!ai.apiKey || !!preset.keyless,
    provider: ai.provider,
    model: ai.model || preset.defaultModel || null,
    baseUrl: ai.baseUrl || preset.baseUrl || null,
    copilotConfigured: copilotConfigured(ai.copilot),
    features: ai.features,
    extras: ai.extras,
  });
}

// Verify the configured provider with a tiny live call. Works for Anthropic and
// every OpenAI-compatible provider (the one key powers them all). Copilot is
// tested separately via /api/ai/copilot/test, since it's a delegated per-user call.
export async function POST() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const ai = await getAISettings();
  const preset = providerPreset(ai.provider);
  if (preset.kind === 'copilot') return error('Microsoft 365 Copilot is tested per user — use Connect / Test in the Copilot section.', 400);
  if (!ai.apiKey && !preset.keyless) return error('No API key configured for this provider.', 400);
  try {
    await generate({ model: 'fast', prompt: 'Reply with the single word: ok', maxTokens: 8 });
    return json({ ok: true });
  } catch (e) {
    return error(`Test failed: ${(e as Error).message}`, 502);
  }
}
