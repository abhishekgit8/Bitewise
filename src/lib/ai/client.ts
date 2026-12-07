import type { AiProviderId, ChatMessage } from "./types";

/**
 * One OpenAI-compatible chat client for Groq, NVIDIA NIM and OpenRouter.
 *
 * This module is pure: it takes `(baseUrl, apiKey, model, messages)` and never
 * imports `env` or `server-only`, so the benchmark script can call it directly.
 *
 * Provider differences handled here:
 * - JSON `response_format` is only sent when the provider/model is expected to
 *   support it; otherwise the prompt's "return only JSON" instruction is used.
 * - If a provider still rejects `response_format` with a 400, we retry once
 *   without it.
 * - Empty content is reported as `empty`, so the chain can move on.
 * - HTTP 429 is reported with any `Retry-After` delay so the caller can trip a
 *   circuit breaker for that provider/model.
 */

export type CallFailureKind =
  | "timeout"
  | "rate_limit"
  | "quota"
  | "server"
  | "empty"
  | "http"
  | "network";

export type ChatCallResult =
  | {
      ok: true;
      content: string;
      latencyMs: number;
      usedJsonMode: boolean;
    }
  | {
      ok: false;
      kind: CallFailureKind;
      status?: number;
      retryAfterMs?: number;
    };

export type ChatCallArgs = {
  provider: AiProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
  /**
   * `auto` (default) uses the capability map. `off` is used for the one repair
   * retry after a provider rejects JSON mode.
   */
  jsonMode?: "auto" | "on" | "off";
};

type CompletionPayload = {
  choices?: Array<{
    message?: {
      content?: unknown;
      /** Reasoning models may expose their scratchpad here; never parse it. */
      reasoning?: unknown;
      reasoning_content?: unknown;
      thinking?: unknown;
    };
    text?: unknown;
  }>;
  error?: { message?: string };
};

const NON_CHAT_MODEL = /(whisper|tts|embed|rerank|guard|moderation|audio)/i;

/**
 * Reasoning models (gpt-oss, Qwen3, Nemotron, DeepSeek-R1, o-series) spend
 * output tokens on hidden reasoning before the answer. Give them a larger
 * completion budget and use the modern `max_completion_tokens` field where
 * OpenAI-compatible providers expect it.
 */
const REASONING_MODEL =
  /gpt-oss|qwen3|qwen-3|reason|nemotron|deepseek-r1|(?:^|[/:])o[1-9](?:$|[-:])/i;

function isReasoningModel(model: string): boolean {
  return REASONING_MODEL.test(model);
}

function completionTokenField(model: string): "max_tokens" | "max_completion_tokens" {
  return isReasoningModel(model) ? "max_completion_tokens" : "max_tokens";
}

function completionTokenBudget(model: string): number {
  return isReasoningModel(model) ? 8_192 : 2_048;
}

/**
 * Heuristic JSON-mode capability check. Chat models on all three providers are
 * expected to accept `response_format: { type: "json_object" }`; audio,
 * embedding, rerank and moderation endpoints are not chat models at all. The
 * 400 fallback in `callOnce` covers models that deviate from that expectation.
 */
export function supportsJsonResponseFormat(
  _provider: AiProviderId,
  model: string,
): boolean {
  return !NON_CHAT_MODEL.test(model);
}

/** Remove a leading/trailing Markdown code fence, then any stray fence line. */
export function stripCodeFences(raw: string): string {
  let text = raw.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json|javascript|js)?\s*/i, "");
    text = text.replace(/\s*```$/i, "");
  }
  return text.trim();
}

/**
 * Remove model scratchpads before parsing. Some providers put the final answer
 * in `content` with `<think>…</think>` inline; others use harmony channels.
 * Reasoning fields (`reasoning`, `reasoning_content`, `thinking`) are ignored
 * entirely in `extractContent` — this only cleans an inline block.
 */
export function stripReasoning(raw: string): string {
  return raw
    .replace(/<(think|thinking|reasoning|analysis)>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?(think|thinking|reasoning|analysis)>/gi, "")
    .replace(/<\|channel\|>analysis[\s\S]*?<\|end\|>/gi, "")
    .replace(/<\|begin_of_thought\|>[\s\S]*?<\|end_of_thought\|>/gi, "")
    .trim();
}

/** Strip reasoning blocks and code fences, leaving only the answer text. */
export function cleanModelContent(raw: string): string {
  return stripCodeFences(stripReasoning(raw));
}

/**
 * Parse the final JSON answer from a model response. Tries the cleaned text
 * first, then the first…last bracket span, then the last object/array. A zod
 * schema still validates whatever comes out, so this can be liberal.
 */
export function parseModelJson(raw: string): unknown | undefined {
  const cleaned = cleanModelContent(raw);

  try {
    return JSON.parse(cleaned);
  } catch {
    // Fall through to bracket extraction for models that add prose.
  }

  const objectStart = cleaned.indexOf("{");
  const arrayStart = cleaned.indexOf("[");
  const starts = [objectStart, arrayStart].filter((index) => index >= 0);
  if (starts.length > 0) {
    const start = Math.min(...starts);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // Fall through to the final-object attempt.
      }
    }
  }

  const lastObject = cleaned.lastIndexOf("{");
  const lastClose = cleaned.lastIndexOf("}");
  if (lastObject >= 0 && lastClose > lastObject) {
    try {
      return JSON.parse(cleaned.slice(lastObject, lastClose + 1));
    } catch {
      // Give up; the chain treats this as invalid JSON.
    }
  }

  return undefined;
}

/** Parse a Retry-After header (seconds or HTTP date) into milliseconds. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  // Most providers send a whole number of seconds.
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds)) return undefined;
    return Math.min(Math.max(seconds * 1000, 0), 10 * 60 * 1000);
  }

  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.min(Math.max(date - Date.now(), 0), 10 * 60 * 1000);
}

function looksLikeQuota(body: string): boolean {
  return /quota|credit|billing|insufficient|exceeded your current/i.test(body);
}

function looksLikeJsonModeRejection(body: string): boolean {
  return /response_format|json_object|json mode|unsupported.*(parameter|response)/i.test(
    body,
  );
}

function looksLikeTokenFieldRejection(body: string): boolean {
  return /max_completion_tokens|max_tokens|completion token/i.test(body);
}

function mapHttpFailure(status: number, body: string): CallFailureKind {
  if (status === 429) return "rate_limit";
  if (status === 402 || looksLikeQuota(body)) return "quota";
  if (status >= 500) return "server";
  return "http";
}

function extractContent(payload: CompletionPayload | undefined): string | null {
  if (!payload) return null;

  const choice = payload.choices?.[0];
  const content = choice?.message?.content;

  if (typeof content === "string" && content.trim().length > 0) {
    return content;
  }

  // Some gateways return an array of content parts.
  if (Array.isArray(content)) {
    const text = content
      .map((part) =>
        part && typeof part === "object" && "text" in part
          ? String((part as { text?: unknown }).text ?? "")
          : "",
      )
      .join("")
      .trim();
    if (text.length > 0) return text;
  }

  // Legacy/completions-style payloads.
  if (typeof choice?.text === "string" && choice.text.trim().length > 0) {
    return choice.text;
  }

  return null;
}

type SingleCall = {
  status: number;
  body: string;
  retryAfterMs?: number;
  ok: boolean;
};

async function fetchOnce(
  args: ChatCallArgs,
  includeJsonMode: boolean,
  tokenField: "max_tokens" | "max_completion_tokens",
  timeoutMs: number,
): Promise<SingleCall | { network: true; timeout: boolean }> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const body: Record<string, unknown> = {
      model: args.model,
      messages: args.messages,
      temperature: 0.2,
      // Reasoning models must not have their answer starved by a small cap.
      [tokenField]: completionTokenBudget(args.model),
    };
    if (includeJsonMode) {
      body.response_format = { type: "json_object" };
    }

    const response = await fetch(`${args.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        "content-type": "application/json",
        ...(args.extraHeaders ?? {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await response.text();
    return {
      status: response.status,
      body: text,
      ok: response.ok,
      retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
    };
  } catch {
    return { network: true, timeout: timedOut };
  } finally {
    clearTimeout(timer);
  }
}

function wantsJsonMode(args: ChatCallArgs): boolean {
  if (args.jsonMode === "off") return false;
  if (args.jsonMode === "on") return true;
  return supportsJsonResponseFormat(args.provider, args.model);
}

/**
 * Call one provider/model. Never throws. A 400 caused by `response_format` is
 * retried once without JSON mode, which is the provider-difference safety net
 * promised by the capability map.
 */
export async function callChatCompletion(
  args: ChatCallArgs,
): Promise<ChatCallResult> {
  const started = Date.now();
  let jsonMode = wantsJsonMode(args);
  let tokenField = completionTokenField(args.model);

  const first = await fetchOnce(args, jsonMode, tokenField, args.timeoutMs);

  if ("network" in first) {
    return { ok: false, kind: first.timeout ? "timeout" : "network" };
  }

  let response = first;

  // Provider-difference safety net: retry once without JSON mode when a
  // provider rejects `response_format`, and once with the other completion
  // token field when it rejects `max_tokens` / `max_completion_tokens`.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (response.ok || response.status !== 400) break;

    const remaining = args.timeoutMs - (Date.now() - started);
    if (remaining <= 500) break;

    if (jsonMode && looksLikeJsonModeRejection(response.body)) {
      jsonMode = false;
    } else if (looksLikeTokenFieldRejection(response.body)) {
      tokenField =
        tokenField === "max_tokens" ? "max_completion_tokens" : "max_tokens";
    } else {
      break;
    }

    const retry = await fetchOnce(args, jsonMode, tokenField, remaining);
    if ("network" in retry) {
      return { ok: false, kind: retry.timeout ? "timeout" : "network" };
    }
    response = retry;
  }

  const usedJsonMode = jsonMode;

  if (!response.ok) {
    return {
      ok: false,
      kind: mapHttpFailure(response.status, response.body),
      status: response.status,
      retryAfterMs: response.retryAfterMs,
    };
  }

  let payload: CompletionPayload | undefined;
  try {
    payload = JSON.parse(response.body) as CompletionPayload;
  } catch {
    return { ok: false, kind: "empty" };
  }

  const content = extractContent(payload);
  if (!content) {
    return { ok: false, kind: "empty" };
  }

  return {
    ok: true,
    content,
    latencyMs: Date.now() - started,
    usedJsonMode,
  };
}
