import "server-only";
import { cacheGetJson, cacheSetJson } from "@/lib/redis";
import type { ChainEntry } from "./types";

/**
 * Short-lived circuit breaker for a provider/model, stored in Upstash Redis.
 *
 * Redis is fail-soft: if it is unavailable, `isCircuitOpen` returns false and
 * `tripCircuit` does nothing. A cache outage must never take AI down; it only
 * means one unhealthy provider may be retried on the next request.
 */

const KEY_PREFIX = "ai:circuit";
const MIN_TTL_MS = 5_000;
const MAX_TTL_MS = 10 * 60 * 1000;

/**
 * Per-process mirror of the Redis breaker. It is the primary store in
 * no-Redis mode and a fast path when Redis is slow/unhealthy.
 */
const memoryCircuits = new Map<string, number>();

function circuitKey(entry: ChainEntry): string {
  return `${KEY_PREFIX}:${entry.provider}:${encodeURIComponent(entry.model)}`;
}

function readMemory(key: string): number | null {
  const until = memoryCircuits.get(key);
  if (until === undefined) return null;
  if (until <= Date.now()) {
    memoryCircuits.delete(key);
    return null;
  }
  return until;
}

function writeMemory(key: string, until: number): void {
  memoryCircuits.set(key, until);
  if (memoryCircuits.size > 5_000) {
    const now = Date.now();
    for (const [entryKey, entryUntil] of memoryCircuits) {
      if (entryUntil <= now) memoryCircuits.delete(entryKey);
    }
  }
}

function clampTtl(ttlMs: number): number {
  if (!Number.isFinite(ttlMs)) return 60_000;
  return Math.min(Math.max(Math.round(ttlMs), MIN_TTL_MS), MAX_TTL_MS);
}

/** True while the provider/model should be skipped. Fails open. */
export async function isCircuitOpen(entry: ChainEntry): Promise<boolean> {
  const key = circuitKey(entry);

  // A local trip is authoritative for this instance, even if Redis is down.
  if (readMemory(key) !== null) return true;

  const value = await cacheGetJson<number | string>(key);
  if (value === null) return false;

  const until = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(until)) return false;
  if (until > Date.now()) {
    writeMemory(key, until);
    return true;
  }
  return false;
}

/**
 * Open the circuit for `ttlMs`. Called on 429 (honouring Retry-After), 5xx,
 * quota exhaustion, timeouts and repeated invalid JSON. TTL is clamped to
 * 5s–10min so a bad provider recovers quickly and a long Retry-After cannot
 * freeze the whole chain forever.
 */
export async function tripCircuit(
  entry: ChainEntry,
  ttlMs: number,
): Promise<void> {
  const ttl = clampTtl(ttlMs);
  const key = circuitKey(entry);
  const until = Date.now() + ttl;

  writeMemory(key, until);
  await cacheSetJson(key, until, Math.ceil(ttl / 1000));
}
