/**
 * Benchmark every entry in AI_TEXT_CHAIN and AI_VISION_CHAIN.
 *
 * - 5 runs per entry by default (set BENCHMARK_RUNS to override)
 * - real interaction and vision prompts, validated with the same zod schemas
 * - p50/p95 latency, valid-JSON rate and failure breakdown
 * - prints a suggested ordering (reliability first, then speed)
 *
 * Usage:
 *   npm run benchmark:models
 *
 * Reads `.env.local` then `.env` (existing process env wins). Never prints API
 * keys. This script imports only the pure AI modules, not `server-only` config.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";
import type { z } from "zod";
import {
  callChatCompletion,
  parseModelJson,
} from "../src/lib/ai/client";
import {
  buildProviderRegistry,
  chainEntryLabel,
  parseChain,
  resolveChain,
} from "../src/lib/ai/providers";
import type { AiProviderId, ChainEntry, ChatMessage } from "../src/lib/ai/types";
import {
  buildInteractionMessages,
  buildVisionMessages,
} from "../src/lib/ai/prompts";
import {
  interactionResultSchema,
  visionExtractionSchema,
} from "../src/lib/schemas";

// --- tiny .env loader (no dotenv dependency) --------------------------------

function loadEnvFile(path: string): void {
  if (!existsSync(path)) return;

  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    let trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (trimmed.startsWith("export ")) trimmed = trimmed.slice(7).trim();

    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(resolve(process.cwd(), ".env.local"));
loadEnvFile(resolve(process.cwd(), ".env"));

// --- generated food-ish image for the vision prompt -------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/** A 128x128 orange circle on a light plate — enough for a real vision call. */
function makeFoodImageDataUrl(size = 128): string {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const center = (size - 1) / 2;
  const radius = size * 0.32;
  let offset = 0;

  for (let y = 0; y < size; y += 1) {
    raw[offset] = 0; // PNG filter: none
    offset += 1;
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot(x - center, y - center);
      const inside = distance <= radius;
      raw[offset] = inside ? 230 : 244;
      raw[offset + 1] = inside ? 126 : 241;
      raw[offset + 2] = inside ? 34 : 235;
      offset += 3;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB
  header[10] = 0; // compression
  header[11] = 0; // filter
  header[12] = 0; // interlace

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);

  return `data:image/png;base64,${png.toString("base64")}`;
}

function imageFromEnvOrGenerated(): string {
  const path = process.env.BENCHMARK_IMAGE?.trim();
  if (!path) return makeFoodImageDataUrl();

  const absolute = resolve(process.cwd(), path);
  if (!existsSync(absolute)) {
    console.warn(`[benchmark] BENCHMARK_IMAGE not found at ${absolute}; using the generated image.`);
    return makeFoodImageDataUrl();
  }

  const extension = absolute.toLowerCase().split(".").pop() ?? "png";
  const mime =
    extension === "jpg" || extension === "jpeg"
      ? "image/jpeg"
      : extension === "webp"
        ? "image/webp"
        : "image/png";
  return `data:${mime};base64,${readFileSync(absolute).toString("base64")}`;
}

// --- benchmark ---------------------------------------------------------------

type ChainName = "text" | "vision";

type BenchRow = {
  chain: ChainName;
  provider: AiProviderId;
  model: string;
  runs: number;
  valid: number;
  p50: number | null;
  p95: number | null;
  failures: Record<string, number>;
};

function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))] ?? null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

function formatMs(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)} ms`;
}

async function benchmarkEntry<T>(
  chain: ChainName,
  entry: ChainEntry,
  messages: ChatMessage[],
  schema: z.ZodType<T>,
  runs: number,
): Promise<BenchRow> {
  const config = registry[entry.provider];
  if (!config) {
    throw new Error(`No config for ${entry.provider}`);
  }

  const latencies: number[] = [];
  const failures: Record<string, number> = {};
  let valid = 0;

  for (let run = 0; run < runs; run += 1) {
    const result = await callChatCompletion({
      provider: entry.provider,
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      model: entry.model,
      messages,
      timeoutMs,
    });

    if (!result.ok) {
      failures[result.kind] = (failures[result.kind] ?? 0) + 1;
      continue;
    }

    const parsed = parseModelJson(result.content);
    if (parsed === undefined) {
      failures.invalid_json = (failures.invalid_json ?? 0) + 1;
      continue;
    }

    if (!schema.safeParse(parsed).success) {
      failures.schema = (failures.schema ?? 0) + 1;
      continue;
    }

    valid += 1;
    latencies.push(result.latencyMs);
  }

  return {
    chain,
    provider: entry.provider,
    model: entry.model,
    runs,
    valid,
    p50: percentile(latencies, 50),
    p95: percentile(latencies, 95),
    failures,
  };
}

function suggest(rows: readonly BenchRow[]): string {
  const sorted = [...rows].sort((a, b) => {
    const aRate = a.valid / a.runs;
    const bRate = b.valid / b.runs;
    if (bRate !== aRate) return bRate - aRate;
    const aP50 = a.p50 ?? Number.POSITIVE_INFINITY;
    const bP50 = b.p50 ?? Number.POSITIVE_INFINITY;
    if (aP50 !== bP50) return aP50 - bP50;
    return (a.p95 ?? Number.POSITIVE_INFINITY) - (b.p95 ?? Number.POSITIVE_INFINITY);
  });

  const usable = sorted.filter((row) => row.valid > 0);
  return usable.length > 0
    ? usable.map((row) => `${row.provider}:${row.model}`).join(",")
    : "none";
}

function printRows(rows: readonly BenchRow[]): void {
  const header = [
    "chain".padEnd(7),
    "entry".padEnd(52),
    "valid".padEnd(7),
    "p50".padEnd(10),
    "p95".padEnd(10),
    "failures",
  ].join(" ");

  console.log(header);
  console.log("-".repeat(header.length));

  for (const row of rows) {
    const failureText =
      Object.entries(row.failures)
        .map(([kind, count]) => `${kind}:${count}`)
        .join(",") || "—";
    console.log(
      [
        row.chain.padEnd(7),
        chainEntryLabel({ provider: row.provider, model: row.model }).padEnd(52),
        `${row.valid}/${row.runs}`.padEnd(7),
        formatMs(row.p50).padEnd(10),
        formatMs(row.p95).padEnd(10),
        failureText,
      ].join(" "),
    );
  }
}

function printChain(
  name: ChainName,
  raw: string | undefined,
  resolved: readonly ChainEntry[],
): void {
  const configured = new Set(resolved.map(chainEntryLabel));
  const requested = parseChain(raw);
  const skipped = requested.filter((entry) => !configured.has(chainEntryLabel(entry)));

  console.log(`\n${name} chain:`);
  console.log(
    `  using: ${resolved.length > 0 ? resolved.map(chainEntryLabel).join(", ") : "(none)"}`,
  );
  if (skipped.length > 0) {
    console.log(
      `  skipped (missing provider key): ${skipped.map(chainEntryLabel).join(", ")}`,
    );
  }
}

// --- main --------------------------------------------------------------------

const registry = buildProviderRegistry({
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GROQ_BASE_URL: process.env.GROQ_BASE_URL,
  NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
  NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_BASE_URL: process.env.OPENROUTER_BASE_URL,
});

const fallbackModel = process.env.OPENROUTER_MODEL?.trim() || "openrouter/free";
const textChain = resolveChain({
  raw: process.env.AI_TEXT_CHAIN,
  registry,
  fallbackModel,
});
const visionChain = resolveChain({
  raw: process.env.AI_VISION_CHAIN,
  registry,
  fallbackModel,
});

const parsedRuns = Number(process.env.BENCHMARK_RUNS ?? 5);
const runs = Number.isFinite(parsedRuns)
  ? Math.min(Math.max(Math.round(parsedRuns), 1), 10)
  : 5;

const parsedTimeout = Number(process.env.AI_CALL_TIMEOUT_MS ?? 30_000);
const timeoutMs = Number.isFinite(parsedTimeout)
  ? Math.min(Math.max(Math.round(parsedTimeout), 5_000), 120_000)
  : 30_000;

const textMessages = buildInteractionMessages({
  foodName: "Grapefruit and spinach salad with grilled salmon",
  ingredients: [
    "grapefruit",
    "spinach",
    "salmon",
    "olive oil",
    "lemon",
    "salt",
  ],
  medications: ["atorvastatin", "warfarin"],
  allergies: ["fish"],
  sensitivities: ["lactose"],
});

const visionMessages = buildVisionMessages(imageFromEnvOrGenerated());

async function main(): Promise<void> {
  console.log("BiteWise model benchmark");
  console.log(`Runs per entry: ${runs}`);
  console.log(`Per-call timeout: ${Math.round(timeoutMs / 1000)}s`);
  console.log("No API keys are printed; only provider/model labels and timings.");

  printChain("text", process.env.AI_TEXT_CHAIN, textChain);
  printChain("vision", process.env.AI_VISION_CHAIN, visionChain);

  if (textChain.length === 0 && visionChain.length === 0) {
    console.log(
      "\nNo benchmarkable entries. Add at least one provider key and an AI_TEXT_CHAIN / AI_VISION_CHAIN entry to .env.local.",
    );
    return;
  }

  const rows: BenchRow[] = [];

  for (const entry of textChain) {
    console.log(`\nRunning text entry ${chainEntryLabel(entry)} (${runs}x)…`);
    rows.push(
      await benchmarkEntry("text", entry, textMessages, interactionResultSchema, runs),
    );
  }

  for (const entry of visionChain) {
    console.log(`\nRunning vision entry ${chainEntryLabel(entry)} (${runs}x)…`);
    rows.push(
      await benchmarkEntry("vision", entry, visionMessages, visionExtractionSchema, runs),
    );
  }

  console.log("\nResults");
  printRows(rows);

  const textRows = rows.filter((row) => row.chain === "text");
  const visionRows = rows.filter((row) => row.chain === "vision");

  console.log("\nSuggested ordering (reliability first, then p50 speed):");
  console.log(`AI_TEXT_CHAIN=${suggest(textRows)}`);
  console.log(`AI_VISION_CHAIN=${suggest(visionRows)}`);
  console.log(
    "\nTip: copy the reliable entries into .env.local, then re-run after adding or removing a provider key.",
  );
  console.log("Allow a short pause between runs to avoid free-tier rate limits.");
  await delay(10);
}

void main();
