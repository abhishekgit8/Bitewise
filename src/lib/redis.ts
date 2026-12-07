import "server-only";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { env } from "@/lib/env";

/**
 * L2 cache + rate limiting, wrapped so Redis can never take the app down.
 *
 * Every call goes through `redisCall`, which:
 *   - returns a typed result instead of throwing
 *   - aborts a request after 800 ms (custom fetch signal)
 *   - disables the SDK's own retries (they multiply the free-tier command cap)
 *   - opens an in-process breaker for 60 s after 3 consecutive failures
 *
 * When the env vars are missing the app runs in no-Redis mode: cache reads are
 * misses, writes are skipped, and rate limiting/circuit breaking use per-process
 * memory. Auth sessions are database-backed and do not touch Redis.
 */

const REDIS_TIMEOUT_MS = 800;
const FAILURE_THRESHOLD = 3;
const BREAKER_OPEN_MS = 60_000;
const RATE_WINDOW_MS = 60 * 60 * 1000;

const TTL = {
  product: 30 * 24 * 60 * 60,
  /** Negative product results are short-lived so a catalog update is seen soon. */
  missing: 15 * 60,
  ai: 7 * 24 * 60 * 60,
} as const;

export type SafeRedisFailure = "disabled" | "open" | "timeout" | "error";

export type SafeRedisResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: SafeRedisFailure };

const redisConfigured = Boolean(
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN,
);

let client: Redis | null = null;
let consecutiveFailures = 0;
let breakerOpenUntil = 0;
let warned = false;

if (!redisConfigured) {
  console.warn(
    "[bitewise] Redis is not configured; running in no-Redis mode (in-process rate limiting and circuit breaker).",
  );
}

function getClient(): Redis | null {
  if (!redisConfigured) return null;
  if (client) return client;

  try {
    client = new Redis({
      url: env.UPSTASH_REDIS_REST_URL ?? "",
      token: env.UPSTASH_REDIS_REST_TOKEN ?? "",
      // Do not let the SDK retry: retries can burn the daily command cap.
      retry: false,
      readYourWrites: false,
      // A fresh 800 ms deadline for every request.
      signal: () => AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    return client;
  } catch {
    return null;
  }
}

function warnOnce(context: string): void {
  if (warned) return;
  warned = true;
  // Never include the URL, token or provider error body.
  console.warn(
    `[bitewise] Redis unavailable (${context}); using in-process fallbacks.`,
  );
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "AbortError" ||
    error.name === "TimeoutError" ||
    /abort|timed? ?out/i.test(error.message)
  );
}

/**
 * The single wrapper every Redis call must use. Never throws.
 */
export async function redisCall<T>(
  context: string,
  operation: (redis: Redis) => Promise<T>,
): Promise<SafeRedisResult<T>> {
  if (!redisConfigured) return { ok: false, reason: "disabled" };
  if (Date.now() < breakerOpenUntil) return { ok: false, reason: "open" };

  const redis = getClient();
  if (!redis) return { ok: false, reason: "disabled" };

  try {
    const value = await operation(redis);
    consecutiveFailures = 0;
    return { ok: true, value };
  } catch (error) {
    consecutiveFailures += 1;
    if (consecutiveFailures >= FAILURE_THRESHOLD) {
      consecutiveFailures = 0;
      breakerOpenUntil = Date.now() + BREAKER_OPEN_MS;
    }
    warnOnce(context);
    return {
      ok: false,
      reason: isTimeoutError(error) ? "timeout" : "error",
    };
  }
}

/** Snapshot for diagnostics/tests. Contains no URL or token. */
export function redisHealthSnapshot(): {
  configured: boolean;
  breakerOpen: boolean;
  breakerOpenUntil: number;
} {
  return {
    configured: redisConfigured,
    breakerOpen: Date.now() < breakerOpenUntil,
    breakerOpenUntil,
  };
}

// --- cache -----------------------------------------------------------------

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const result = await redisCall("cache:get", (redis) => redis.get<T>(key));
  return result.ok ? result.value : null;
}

export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  await redisCall("cache:set", (redis) =>
    redis.set(key, value, { ex: ttlSeconds }),
  );
}

/**
 * Read several keys in one command. Used where two lookups are always needed
 * (product + negative marker) so a request does not spend two commands.
 */
export async function cacheGetManyJson<T>(
  keys: string[],
): Promise<Array<T | null>> {
  if (keys.length === 0) return [];
  const result = await redisCall("cache:mget", (redis) =>
    redis.mget<(T | null)[]>(...keys),
  );
  return result.ok ? result.value : keys.map(() => null);
}

export async function cacheDel(key: string): Promise<void> {
  await redisCall("cache:del", (redis) => redis.del(key));
}

/** Mark an Open Food Facts barcode that does not exist (short negative cache). */
export async function markMissing(code: string): Promise<void> {
  await cacheSetJson(offMissingKey(code), 1, TTL.missing);
}

export async function isMarkedMissing(code: string): Promise<boolean> {
  const value = await cacheGetJson<number | string>(offMissingKey(code));
  return value !== null;
}

// --- key builders ----------------------------------------------------------
// Raw medication/allergy names never appear here; only the profile hash.

export function offProductKey(code: string): string {
  return `off:barcode:${code}`;
}

export function offMissingKey(code: string): string {
  return `off:missing:${code}`;
}

export function barcodeAiKey(code: string, profileHash: string): string {
  return `ai:barcode:${code}:${profileHash}`;
}

/** Lowercase, strip punctuation, collapse whitespace. */
export function normalizeFoodQuery(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function interactionAiKey(
  foodQuery: string,
  profileHash: string,
): string {
  return `ai:interaction:${normalizeFoodQuery(foodQuery)}:${profileHash}`;
}

export const CACHE_TTL = TTL;

// --- rate limiting ---------------------------------------------------------

let limiter: Ratelimit | null = null;

function getLimiter(redis: Redis): Ratelimit {
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(env.AI_RATE_LIMIT_MAX, "1 h"),
      prefix: "bitewise:rl:ai",
    });
  }
  return limiter;
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; reason: "rate_limit" };

/** Best-effort per-process sliding window used when Redis is unavailable. */
const memoryWindows = new Map<string, number[]>();

function memoryRateLimit(userId: string): RateLimitResult {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (memoryWindows.get(userId) ?? []).filter((time) => time > cutoff);

  if (recent.length >= env.AI_RATE_LIMIT_MAX) {
    memoryWindows.set(userId, recent);
    return { allowed: false, reason: "rate_limit" };
  }

  recent.push(now);
  memoryWindows.set(userId, recent);

  // Bound memory if many distinct users appear during an outage.
  if (memoryWindows.size > 10_000) {
    for (const [key, times] of memoryWindows) {
      if (times.length === 0 || times[times.length - 1] <= cutoff) {
        memoryWindows.delete(key);
      }
    }
  }

  return { allowed: true };
}

/**
 * `AI_RATE_LIMIT_MAX` requests / hour / user. Redis is the shared counter; if it
 * is unavailable the same limit is enforced per server instance. A Redis
 * failure never allows unlimited calls, and never blocks because of the failure
 * itself.
 */
export async function consumeAiRateLimit(
  userId: string,
): Promise<RateLimitResult> {
  const result = await redisCall("ratelimit", (redis) =>
    getLimiter(redis).limit(userId),
  );

  if (!result.ok) return memoryRateLimit(userId);

  return result.value.success
    ? { allowed: true }
    : { allowed: false, reason: "rate_limit" };
}
