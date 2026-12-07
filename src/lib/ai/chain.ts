import "server-only";
import type { z } from "zod";
import { env } from "@/lib/env";
import {
  buildProviderRegistry,
  chainEntryLabel,
  resolveChain,
} from "./providers";
import {
  callChatCompletion,
  parseModelJson,
  type CallFailureKind,
} from "./client";
import { isCircuitOpen, tripCircuit } from "./circuit";
import type {
  AiFailureReason,
  AiResult,
  AiSource,
  ChainEntry,
  ChatMessage,
} from "./types";

/**
 * Ordered, provider-agnostic AI chain.
 *
 * Flow:
 *   1. walk `AI_TEXT_CHAIN` / `AI_VISION_CHAIN` in order
 *   2. skip provider/models whose circuit is open
 *   3. per-call timeout, bounded by the overall request deadline
 *   4. on 429/5xx/quota/timeout/empty -> next entry
 *   5. on invalid JSON -> one repair attempt on the same entry, then next
 *   6. never throw: every exhausted chain becomes `{ status: "sleeping" }`
 *
 * Cache keys never appear here; callers decide what to cache. The returned
 * `source` is metadata about who answered and must not be used in a key.
 */

const registry = buildProviderRegistry(env);

const chains: Record<"text" | "vision", ChainEntry[]> = {
  text: resolveChain({
    raw: env.AI_TEXT_CHAIN,
    registry,
    fallbackModel: env.OPENROUTER_MODEL,
  }),
  vision: resolveChain({
    raw: env.AI_VISION_CHAIN,
    registry,
    fallbackModel: env.OPENROUTER_MODEL,
  }),
};

export type RequestJsonOptions<T> = {
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  /** Human-readable schema name used in the repair nudge. */
  schemaName: string;
  /** Text and vision chains are configured separately. Defaults to text. */
  kind?: "text" | "vision";
  /** Epoch milliseconds shared across a multi-call request (e.g. photo flow). */
  deadline?: number;
  /** Overrides `AI_TOTAL_BUDGET_MS` when no shared deadline is supplied. */
  budgetMs?: number;
};

type EntrySuccess<T> = {
  kind: "ok";
  data: T;
  source: AiSource;
  latencyMs: number;
};

type EntryFailure = {
  kind: "fail";
  reason: AiFailureReason;
  /** Distinguishes a provider issue from a model that cannot produce JSON. */
  detail: CallFailureKind | "invalid_json";
  retryAfterMs?: number;
};

const REASON_RANK: Record<AiFailureReason, number> = {
  error: 0,
  timeout: 1,
  quota: 2,
  rate_limit: 3,
};

function worseReason(
  current: AiFailureReason,
  next: AiFailureReason,
): AiFailureReason {
  return REASON_RANK[next] > REASON_RANK[current] ? next : current;
}

function reasonFor(detail: CallFailureKind): AiFailureReason {
  switch (detail) {
    case "timeout":
      return "timeout";
    case "rate_limit":
      return "rate_limit";
    case "quota":
      return "quota";
    default:
      return "error";
  }
}

function tripTtlFor(
  detail: EntryFailure["detail"],
  retryAfterMs?: number,
): number {
  switch (detail) {
    case "rate_limit":
      return retryAfterMs ?? 60_000;
    case "quota":
      return 5 * 60_000;
    case "timeout":
    case "server":
      return 30_000;
    case "empty":
      return 20_000;
    case "invalid_json":
      return 60_000;
    default:
      return 15_000;
  }
}

function parseJson(raw: string): unknown | undefined {
  return parseModelJson(raw);
}

function validate<T>(schema: z.ZodType<T>, raw: unknown): T | undefined {
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function extraHeadersFor(entry: ChainEntry): Record<string, string> | undefined {
  if (entry.provider !== "openrouter") return undefined;
  return {
    "HTTP-Referer": env.AUTH_URL,
    "X-Title": "BiteWise",
  };
}

async function callEntry<T>(
  entry: ChainEntry,
  messages: ChatMessage[],
  schema: z.ZodType<T>,
  schemaName: string,
  timeoutMs: number,
  hardDeadline: number,
): Promise<EntrySuccess<T> | EntryFailure> {
  const config = registry[entry.provider];
  if (!config) {
    return { kind: "fail", reason: "error", detail: "http" };
  }

  const first = await callChatCompletion({
    provider: entry.provider,
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: entry.model,
    messages,
    timeoutMs,
    extraHeaders: extraHeadersFor(entry),
  });

  if (!first.ok) {
    return {
      kind: "fail",
      reason: reasonFor(first.kind),
      detail: first.kind,
      retryAfterMs: first.retryAfterMs,
    };
  }

  const firstParsed = validate(schema, parseJson(first.content));
  if (firstParsed !== undefined) {
    return {
      kind: "ok",
      data: firstParsed,
      source: { provider: entry.provider, model: entry.model },
      latencyMs: first.latencyMs,
    };
  }

  // One repair attempt on the same provider/model, still inside the overall
  // deadline. Without this remaining-time check a slow first call could let the
  // repair overrun `AI_TOTAL_BUDGET_MS`.
  const repairRemaining = hardDeadline - Date.now();
  if (repairRemaining < 500) {
    return { kind: "fail", reason: "timeout", detail: "invalid_json" };
  }

  const repair = await callChatCompletion({
    provider: entry.provider,
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: entry.model,
    messages: [
      ...messages,
      // Show the model its own bad answer so the nudge is meaningful.
      { role: "assistant", content: first.content },
      {
        role: "user",
        content: `Your previous reply was not valid JSON for the ${schemaName} schema. Return ONLY valid JSON. No markdown, no code fences, no prose.`,
      },
    ],
    timeoutMs: Math.min(timeoutMs, repairRemaining),
    extraHeaders: extraHeadersFor(entry),
  });

  if (!repair.ok) {
    return {
      kind: "fail",
      reason: reasonFor(repair.kind),
      detail: repair.kind,
      retryAfterMs: repair.retryAfterMs,
    };
  }

  const repaired = validate(schema, parseJson(repair.content));
  if (repaired !== undefined) {
    return {
      kind: "ok",
      data: repaired,
      source: { provider: entry.provider, model: entry.model },
      latencyMs: first.latencyMs + repair.latencyMs,
    };
  }

  return { kind: "fail", reason: "error", detail: "invalid_json" };
}

export async function requestJson<T>({
  messages,
  schema,
  schemaName,
  kind = "text",
  deadline,
  budgetMs,
}: RequestJsonOptions<T>): Promise<AiResult<T>> {
  const chain = chains[kind];
  if (chain.length === 0) {
    return { status: "sleeping", reason: "error" };
  }

  const started = Date.now();
  const hardDeadline =
    deadline ?? started + (budgetMs ?? env.AI_TOTAL_BUDGET_MS);

  let reason: AiFailureReason = "error";
  let attempted = false;

  for (const entry of chain) {
    const remaining = hardDeadline - Date.now();
    if (remaining < 1_000) {
      reason = worseReason(reason, "timeout");
      break;
    }

    if (await isCircuitOpen(entry)) {
      continue;
    }

    attempted = true;
    const timeoutMs = Math.min(env.AI_CALL_TIMEOUT_MS, remaining);

    // A second per-entry clock: if the entry itself is slow, move on; the
    // overall `remaining` is recomputed at the top of the next iteration.
    const attempt = await callEntry(
      entry,
      messages,
      schema,
      schemaName,
      timeoutMs,
      hardDeadline,
    );

    if (attempt.kind === "ok") {
      return { status: "ok", data: attempt.data, source: attempt.source };
    }

    reason = worseReason(reason, attempt.reason);
    await tripCircuit(
      entry,
      tripTtlFor(attempt.detail, attempt.retryAfterMs),
    );

    // Do not log prompts, keys or provider response bodies. The provider/model
    // label is safe to expose for diagnostics.
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        `[bitewise] AI entry ${chainEntryLabel(entry)} failed (${attempt.detail}); trying the next entry.`,
      );
    }
  }

  // Every entry was skipped by an open circuit. Surface a temporary failure so
  // the UI still renders the friendly sleeping state.
  if (!attempted) {
    return { status: "sleeping", reason: "error" };
  }

  return { status: "sleeping", reason };
}

/** Chain labels for diagnostics/benchmarks. Never includes secrets. */
export function configuredChains(): Record<"text" | "vision", string[]> {
  return {
    text: chains.text.map(chainEntryLabel),
    vision: chains.vision.map(chainEntryLabel),
  };
}
