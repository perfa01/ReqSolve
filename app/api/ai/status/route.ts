/**
 * Read-only AI configuration snapshot for the agent UI (any signed-in user).
 */
import { isResponse, json, requireUser } from '@/lib/api';
import { copilotConfigured, getAISettings } from '@/lib/settings';
import { providerPreset } from '@/lib/ai/presets';

// Lets the UI show AI state without ever exposing the key.
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const ai = await getAISettings();
  const preset = providerPreset(ai.provider);
  return json({
    configured: !!ai.apiKey || !!preset.keyless,
    provider: ai.provider,
    model: ai.extras.modelOverride || ai.model || preset.defaultModel || null,
    baseUrl: ai.baseUrl || preset.baseUrl || null,
    copilotConfigured: copilotConfigured(ai.copilot),
    features: ai.features,
    extras: ai.extras,
    embeddings: 'ollama',
    embedModel: process.env.OLLAMA_EMBED_MODEL || 'bge-m3',
  });
}
