/**
 * Shared AI types. This module is intentionally pure (no `server-only`, no
 * `env`) so the benchmark script and client-safe modules can import it.
 */

export type AiProviderId = "groq" | "nvidia" | "openrouter";

/** Why an AI request ended in the "AI is sleeping" state. */
export type AiFailureReason = "rate_limit" | "quota" | "timeout" | "error";

/** Which provider/model produced a result. Metadata only — never a cache key. */
export type AiSource = {
  provider: string;
  model: string;
};

export type AiResult<T> =
  | {
      status: "ok";
      data: T;
      cached?: boolean;
      source?: AiSource | null;
    }
  | { status: "sleeping"; reason: AiFailureReason };

export type TextPart = { type: "text"; text: string };
export type ImagePart = {
  type: "image_url";
  image_url: { url: string };
};

export type ChatContent = string | Array<TextPart | ImagePart>;

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: ChatContent;
};

/** One ordered fallback entry, e.g. `{ provider: "groq", model: "…" }`. */
export type ChainEntry = {
  provider: AiProviderId;
  model: string;
};

export type ProviderConfig = {
  id: AiProviderId;
  baseUrl: string;
  apiKey: string;
};

/** Only providers with a non-empty API key are present. */
export type ProviderRegistry = Partial<Record<AiProviderId, ProviderConfig>>;
