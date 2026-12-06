import "server-only";
import type { z } from "zod";
import { env, embeddingsEnabled } from "@/lib/env";

/**
 * Resilient OpenRouter wrapper.
 *
 * Contract: never throw to the caller. Every failure becomes a `sleeping`
 * result that the UI can render as the "AI is sleeping" state.
 *
 * - 15s timeout via AbortController
 * - JSON-only response, code fences stripped
 * - zod validation, one retry with a "valid JSON only" nudge
 * - HTTP 429 -> rate_limit, 402 / quota text -> quota, abort -> timeout
 * - anything else -> error
 */

const BASE_URL = env.OPENROUTER_BASE_URL;
const TIMEOUT_MS = 15_000;
const EMBEDDING_TIMEOUT_MS = 10_000;

export type AiFailureReason = "rate_limit" | "quota" | "timeout" | "error";

export type AiResult<T> =
  | { status: "ok"; data: T; cached?: boolean }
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

type CompletionPayload = {
  choices?: Array<{ message?: { content?: string | null } }>;
  error?: { message?: string };
};

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(stripCodeFences(raw));
  } catch {
    return undefined;
  }
}

function mapHttpFailure(status: number, bodyText: string): AiFailureReason {
  if (status === 429) return "rate_limit";
  if (status === 402) return "quota";
  if (/quota|credit|billing|insufficient/i.test(bodyText)) return "quota";
  return "error";
}

type CompletionAttempt =
  | { kind: "ok"; content: string }
  | { kind: "sleeping"; reason: AiFailureReason };

async function callOnce(messages: ChatMessage[]): Promise<CompletionAttempt> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "content-type": "application/json",
        "HTTP-Referer": env.AUTH_URL,
        "X-Title": "VitalPlate",
      },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL,
        messages,
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    const text = await response.text();

    if (!response.ok) {
      return { kind: "sleeping", reason: mapHttpFailure(response.status, text) };
    }

    const payload = parseJson(text) as CompletionPayload | undefined;
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      return { kind: "sleeping", reason: "error" };
    }

    return { kind: "ok", content };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { kind: "sleeping", reason: "timeout" };
    }
    return { kind: "sleeping", reason: "error" };
  } finally {
    clearTimeout(timer);
  }
}

type RequestJsonOptions<T> = {
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  /** Human-readable schema name used in the retry nudge. */
  schemaName: string;
};

export async function requestJson<T>({
  messages,
  schema,
  schemaName,
}: RequestJsonOptions<T>): Promise<AiResult<T>> {
  let attemptMessages = messages;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await callOnce(attemptMessages);
    if (response.kind === "sleeping") {
      return { status: "sleeping", reason: response.reason };
    }

    const parsed = parseJson(response.content);
    if (parsed !== undefined) {
      const result = schema.safeParse(parsed);
      if (result.success) {
        return { status: "ok", data: result.data };
      }
    }

    attemptMessages = [
      ...messages,
      {
        role: "user",
        content: `Your previous reply was not valid JSON for the ${schemaName} schema. Return ONLY valid JSON. No markdown, no code fences, no prose.`,
      },
    ];
  }

  return { status: "sleeping", reason: "error" };
}

/**
 * Optional embedding for the L3 semantic cache. Returns null when the model is
 * not configured or the call fails, so L3 is skipped silently.
 */
export async function createEmbedding(text: string): Promise<number[] | null> {
  if (!embeddingsEnabled) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMBEDDING_TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "content-type": "application/json",
        "HTTP-Referer": env.AUTH_URL,
        "X-Title": "VitalPlate",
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
