import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * L3 semantic cache (Postgres + pgvector).
 *
 * `AiCacheEntry.embedding` is an `Unsupported("vector(1536)")` column, so
 * Prisma's typed API cannot read or write it. Everything here uses raw SQL.
 *
 * Contract (see AGENTS.md §4): a failure at this layer must return a miss and
 * let the request continue to the LLM. L3 never throws and never blocks.
 */

const EMBEDDING_DIMENSIONS = 1536;

/** Cosine similarity above which a cached answer is considered equivalent. */
const SIMILARITY_THRESHOLD = 0.94;

export type AiCacheKind = "INTERACTION" | "BARCODE";

function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

export type SimilarAiEntry = {
  key: string;
  result: unknown;
  similarity: number;
};

type SimilarRow = {
  key: string;
  resultJson: unknown;
  similarity: number;
};

function skipReason(embedding: number[]): string | null {
  if (embedding.length === 0) return "empty embedding";
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    // A different embedding model dimension cannot be stored in this column.
    return `embedding has ${embedding.length} dimensions, expected ${EMBEDDING_DIMENSIONS}`;
  }
  return null;
}

/**
 * Find the closest cached entry of `kind` for the same safety profile whose
 * cosine similarity is above the threshold. Returns `null` on a miss or error.
 */
export async function findSimilarAiEntry(
  kind: AiCacheKind,
  embedding: number[],
  profileHash: string,
): Promise<SimilarAiEntry | null> {
  const reason = skipReason(embedding);
  if (reason) {
    console.warn(`[vitalplate] L3 cache skipped: ${reason}.`);
    return null;
  }

  const literal = toVectorLiteral(embedding);

  try {
    const rows = await prisma.$queryRaw<SimilarRow[]>`
      SELECT
        "key",
        "resultJson",
        1 - ("embedding" <=> ${literal}::vector) AS "similarity"
      FROM "AiCacheEntry"
      WHERE "kind" = ${kind}::"AiCacheKind"
        AND "profileHash" = ${profileHash}
        AND "embedding" IS NOT NULL
      ORDER BY "embedding" <=> ${literal}::vector
      LIMIT 1
    `;

    const row = rows[0];
    if (!row) return null;
    if (row.similarity < SIMILARITY_THRESHOLD) return null;

    return {
      key: row.key,
      result: row.resultJson,
      similarity: row.similarity,
    };
  } catch (error) {
    console.warn(
      "[vitalplate] pgvector lookup failed; skipping L3 cache.",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

/**
 * Store a fresh answer with its embedding so later semantically-similar queries
 * can be served from L3. Best-effort: errors are logged and swallowed.
 */
export async function storeAiEntry({
  kind,
  key,
  profileHash,
  embedding,
  result,
}: {
  kind: AiCacheKind;
  key: string;
  profileHash: string;
  embedding: number[];
  result: unknown;
}): Promise<void> {
  const reason = skipReason(embedding);
  if (reason) {
    console.warn(`[vitalplate] L3 store skipped: ${reason}.`);
    return;
  }

  const literal = toVectorLiteral(embedding);

  try {
    await prisma.$executeRaw`
      INSERT INTO "AiCacheEntry"
        ("id", "kind", "key", "profileHash", "embedding", "resultJson", "createdAt")
      VALUES
        (${randomUUID()}, ${kind}::"AiCacheKind", ${key}, ${profileHash},
         ${literal}::vector, ${JSON.stringify(result)}::jsonb, NOW())
    `;
  } catch (error) {
    console.warn(
      "[vitalplate] pgvector store failed; continuing without L3 write.",
      error instanceof Error ? error.message : String(error),
    );
  }
}

// --- interaction-specific convenience wrappers -----------------------------

export function findSimilarInteraction(
  embedding: number[],
  profileHash: string,
): Promise<SimilarAiEntry | null> {
  return findSimilarAiEntry("INTERACTION", embedding, profileHash);
}

export function storeInteractionEmbedding(args: {
  key: string;
  profileHash: string;
  embedding: number[];
  result: unknown;
}): Promise<void> {
  return storeAiEntry({ ...args, kind: "INTERACTION" });
}
