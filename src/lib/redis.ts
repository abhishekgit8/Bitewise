import "server-only";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { env } from "@/lib/env";

/**
 * L2 cache + rate limiting.
 *
 * Every operation fails soft: if Upstash is unreachable or misconfigured the
 * helper returns a miss / allows the request so the app still works. L2 must
 * never turn an AI request into an error page.
 */

const TTL = {
  product: 30 * 24 * 60 * 60,
  missing: 24 * 60 * 60,
  ai: 7 * 24 * 60 * 60,
} as const;

let client: Redis | null = null;
let redisDown = false;
let warned = false;

function getRedis(): Redis | null {
  if (redisDown) return null;
  if (client) return client;
  try {
    client = new Redis({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
    });
    return client;
  } catch {
    redisDown = true;
    return null;
  }
}

function warnOnce(context: string, error: unknown): void {
  if (warned) return;
  warned = true;
  const message = error instanceof Error ? error.message : String(error);
  // Never log keys that contain user data; only the failure context.
  console.warn(
    `[vitalplate] Redis unavailable (${context}); continuing without L2 cache. ${message}`,
  );
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    return await redis.get<T>(key);
  } catch (error) {
    warnOnce("get", error);
    return null;
  }
}

export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(key, value, { ex: ttlSeconds });
  } catch (error) {
    warnOnce("set", error);
  }
}

/** Mark an Open Food Facts barcode that does not exist (negative cache). */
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

function getLimiter(): Ratelimit | null {
  const redis = getRedis();
  if (!redis) return null;
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(15, "1 h"),
      prefix: "vitalplate:rl:ai",
    });
  }
  return limiter;
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; reason: "rate_limit" };

/**
 * 15 AI requests / hour / user. Fails open when Redis is unavailable so a
 * cache outage degrades cost protection, not the feature.
 */
export async function consumeAiRateLimit(
  userId: string,
): Promise<RateLimitResult> {
  const activeLimiter = getLimiter();
  if (!activeLimiter) return { allowed: true };

  try {
    const { success } = await activeLimiter.limit(userId);
    return success ? { allowed: true } : { allowed: false, reason: "rate_limit" };
  } catch (error) {
    warnOnce("ratelimit", error);
    return { allowed: true };
  }
}
