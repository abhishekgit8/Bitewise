import type { z } from "zod";
import type { AiSource } from "./types";

/**
 * Cache envelope for AI results.
 *
 * The cache key never includes a provider or model. The envelope stores who
 * produced the result as metadata only, so switching providers keeps cached
 * answers and diagnostics intact.
 *
 * `readCachedAiResult` also accepts a legacy raw result (written before this
 * envelope existed), which keeps old L2/L3 entries readable after deploy.
 */

export type AiCacheEnvelope = {
  data: unknown;
  meta: {
    provider: string;
    model: string;
    storedAt: string;
  };
};

export type CachedAiResult<T> = {
  data: T;
  source: AiSource | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function sourceFromMeta(meta: unknown): AiSource | null {
  if (!isRecord(meta)) return null;

  const provider = typeof meta.provider === "string" ? meta.provider.trim() : "";
  const model = typeof meta.model === "string" ? meta.model.trim() : "";
  if (!provider || !model || provider === "unknown" || model === "unknown") {
    return null;
  }
  return { provider, model };
}

export function readCachedAiResult<T>(
  raw: unknown,
  schema: z.ZodType<T>,
): CachedAiResult<T> | null {
  if (isRecord(raw) && "data" in raw) {
    const parsed = schema.safeParse(raw.data);
    if (!parsed.success) return null;
    return { data: parsed.data, source: sourceFromMeta(raw.meta) };
  }

  // Legacy entry: the cached value is the validated result itself.
  const parsed = schema.safeParse(raw);
  return parsed.success ? { data: parsed.data, source: null } : null;
}

export function wrapAiResult<T>(
  data: T,
  source: AiSource | null,
): AiCacheEnvelope {
  return {
    data,
    meta: {
      provider: source?.provider ?? "unknown",
      model: source?.model ?? "unknown",
      storedAt: new Date().toISOString(),
    },
  };
}
