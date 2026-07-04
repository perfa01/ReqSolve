/**
 * OpenAI-compatible chat client. One implementation speaks the `/chat/completions`
 * protocol shared by OpenAI, Azure OpenAI, Google Gemini, Mistral, Groq, xAI,
 * DeepSeek, OpenRouter, Together, Ollama and any custom endpoint — so the whole
 * "big providers" family is a single, well-tested path. Server-only.
 *
 * The customer picks one provider and enters one key; this module resolves the
 * base URL + model from the preset (overridable) and issues the request. Anthropic
 * and Microsoft 365 Copilot have their own native paths (see index.ts / copilot.ts).
 */

import 'server-only';
import type { AISettings } from '../settings';
import { providerPreset } from './presets';
import type { GenerateFile } from './index';

export interface ChatOpts {
  system?: string;
  prompt: string;
  maxTokens?: number;
  timeoutMs?: number;
  files?: GenerateFile[];
  /** Ask the provider for a strict JSON object response (used by tool-style tasks). */
  jsonObject?: boolean;
}

/** Resolve the effective endpoint, model and key for an OpenAI-compatible provider. */
function resolve(s: AISettings): { label: string; baseUrl: string; model: string; apiKey: string | null; keyless: boolean } {
  const preset = providerPreset(s.provider);
  const baseUrl = ((s.baseUrl && s.baseUrl.trim()) || preset.baseUrl).replace(/\/$/, '');
  const model = (s.model && s.model.trim()) || preset.defaultModel;
  return { label: preset.label, baseUrl, model, apiKey: s.apiKey, keyless: !!preset.keyless };
}

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

/** Build the user message: plain text, or text + inline images when files are attached. */
function userContent(prompt: string, files?: GenerateFile[]): string | Part[] {
  if (!files || files.length === 0) return prompt;
  const parts: Part[] = [{ type: 'text', text: prompt }];
  for (const f of files) {
    // OpenAI-compatible vision takes images as data URLs. Non-image documents
    // (e.g. PDFs) aren't portable across these providers — skip them with a note
    // rather than failing the whole request (KB import treats reads as best-effort).
    if (f.mime.startsWith('image/')) parts.push({ type: 'image_url', image_url: { url: `data:${f.mime};base64,${f.data}` } });
    else parts[0] = { type: 'text', text: `${prompt}\n\n[A ${f.mime} file was attached but this provider can only read images; its contents were not included.]` };
  }
  return parts;
}

/** One OpenAI-compatible chat completion. Throws on a non-OK response. */
export async function openaiChat(s: AISettings, opts: ChatOpts): Promise<{ text: string; stopReason: string | null }> {
  const { label, baseUrl, model, apiKey, keyless } = resolve(s);
  if (!baseUrl) throw new Error(`${label}: no base URL configured.`);
  if (!apiKey && !keyless) throw new Error(`${label}: no API key configured.`);
  if (!model) throw new Error(`${label}: no model configured.`);

  const messages: Array<{ role: string; content: string | Part[] }> = [];
  if (opts.system) messages.push({ role: 'system', content: opts.system });
  messages.push({ role: 'user', content: userContent(opts.prompt, opts.files) });

  const body: Record<string, unknown> = { model, messages, max_tokens: opts.maxTokens ?? 1024 };
  if (opts.jsonObject) body.response_format = { type: 'json_object' };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    if (res.status === 401 || res.status === 403) throw new Error(`${label}: authentication failed (${res.status}). Check the API key.`);
    throw new Error(`${label} API error ${res.status}: ${detail}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: unknown }; finish_reason?: string }[] };
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  return { text: typeof content === 'string' ? content : '', stopReason: choice?.finish_reason ?? null };
}
