import { createHash } from "node:crypto";

export type SafetyProfileInput = {
  medications: readonly string[];
  allergies: readonly string[];
  sensitivities: readonly string[];
};

/** Trim, lowercase, dedupe and sort so equivalent profiles hash identically. */
export function normalizeList(values: readonly string[]): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => value.trim().toLowerCase())
        .filter((value) => value.length > 0),
    ),
  ).sort();
}

/**
 * Trim and dedupe while keeping the first spelling the user typed, so the
 * profile editor shows `Metformin`, not `metformin`. Hashing still lowercases.
 */
export function dedupeList(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/**
 * Deterministic cache key for a safety profile.
 *
 * Only this hash is ever used in cache keys or as a cache lookup dimension —
 * raw medication and allergy names must never be written to Redis keys, logs
 * or analytics. Recompute whenever the profile changes.
 */
export function computeProfileHash(profile: SafetyProfileInput): string {
  const canonical = JSON.stringify({
    medications: normalizeList(profile.medications),
    allergies: normalizeList(profile.allergies),
    sensitivities: normalizeList(profile.sensitivities),
  });

  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
