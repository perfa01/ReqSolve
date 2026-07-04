/**
 * Embeddings via Ollama BGE-M3 (1024-dim, multilingual) — the only provider.
 * Semantic retrieval needs a real model, so there is no offline hashing mode.
 * Generation (Anthropic) and embeddings are independent (Anthropic has no
 * embeddings endpoint).
 *
 * The bundled Ollama service (docker compose) serves this; or set OLLAMA_BASE_URL.
 * After changing OLLAMA_EMBED_MODEL, run `npm run db:reembed` so stored vectors
 * live in the same space as new query vectors.
 */

import { EMBEDDING_DIM } from '../db/schema';

function l2normalize(v: number[]): number[] {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return v.map((x) => x / norm);
}

/** The configured Ollama embedding model name (defaults to bge-m3). */
export function embedModel(): string {
  return process.env.OLLAMA_EMBED_MODEL || 'bge-m3';
}

// Hard ceiling for an embedding round-trip. A wedged-but-reachable Ollama must
// not hang the suggestion panel or a KB save: on timeout the fetch aborts, the
// caller (`embed`) returns null, and retrieval/saving degrade to lexical-only.
const EMBED_TIMEOUT_MS = 8_000;

/** Calls Ollama. Supports both the newer /api/embed and older /api/embeddings. */
async function ollamaEmbed(text: string): Promise<number[]> {
  const base = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '');
  const model = embedModel();
  // One shared deadline across both endpoint attempts so the total wait is bounded
  // to ~EMBED_TIMEOUT_MS (the signal is absolute from creation, not per-fetch).
  const signal = AbortSignal.timeout(EMBED_TIMEOUT_MS);

  let vec: number[] | null = null;
  // Newer endpoint.
  const r1 = await fetch(`${base}/api/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input: text }),
    signal,
  }).catch(() => null);
  if (r1 && r1.ok) {
    const d = (await r1.json()) as { embeddings?: number[][] };
    if (d.embeddings?.[0]) vec = d.embeddings[0];
  }
  // Older endpoint fallback.
  if (!vec) {
    const r2 = await fetch(`${base}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: text }),
      signal,
    });
    if (!r2.ok) throw new Error(`Ollama embeddings failed: HTTP ${r2.status}`);
    const d = (await r2.json()) as { embedding?: number[] };
    if (!d.embedding) throw new Error('Ollama returned no embedding');
    vec = d.embedding;
  }

  if (vec.length !== EMBEDDING_DIM) {
    throw new Error(
      `Embedding model "${model}" returned ${vec.length} dimensions, but the schema expects ${EMBEDDING_DIM}. ` +
        `Use a 1024-dim model (e.g. bge-m3) or update EMBEDDING_DIM and re-migrate.`,
    );
  }
  return l2normalize(vec);
}

/**
 * Request-time embed. Returns null when Ollama is unreachable so callers degrade
 * gracefully (lexical-only retrieval, skip storing a vector) — never a wrong-space
 * vector that would pollute semantic matches.
 */
export async function embed(text: string): Promise<number[] | null> {
  try {
    return await ollamaEmbed(text);
  } catch (err) {
    console.warn('[reqsolve] embedding failed (is Ollama running?):', (err as Error).message);
    return null;
  }
}

/** Strict embed used by the re-embed script: throws instead of returning null. */
export async function embedStrict(text: string): Promise<number[]> {
  return ollamaEmbed(text);
}
