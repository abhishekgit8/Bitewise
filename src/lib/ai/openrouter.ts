import "server-only";
import { env, embeddingsEnabled } from "@/lib/env";

/**
 * OpenRouter embedding client for the optional L3 semantic cache.
 *
 * Text/vision completions no longer live here: they go through the
 * provider-agnostic client + fallback chain in `src/lib/ai/client.ts` and
 * `src/lib/ai/chain.ts`. Embeddings remain OpenRouter-only because the pgvector
 * column is fixed at 1536 dimensions and `openrouter/free` is not an embedding
 * model.
 *
 * Returns null when the embedding model is not configured or the call fails, so
 * L3 is skipped silently and never blocks a request.
 */

const EMBEDDING_TIMEOUT_MS = 10_000;

export async function createEmbedding(text: string): Promise<number[] | null> {
  const apiKey = env.OPENROUTER_API_KEY;
  if (!embeddingsEnabled || !apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMBEDDING_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.OPENROUTER_BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "HTTP-Referer": env.AUTH_URL,
        "X-Title": "BiteWise",
      },
      body: JSON.stringify({
        model: env.OPENROUTER_EMBEDDING_MODEL,
        input: text.slice(0, 8000),
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      data?: Array<{ embedding?: unknown }>;
    };
    const embedding = payload.data?.[0]?.embedding;
    if (
      Array.isArray(embedding) &&
      embedding.length > 0 &&
      embedding.every((value) => typeof value === "number")
    ) {
      return embedding as number[];
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
