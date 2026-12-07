/**
 * Verify AI_TEXT_CHAIN / AI_VISION_CHAIN entries against live provider catalogs.
 *
 * Usage: npm run verify:chains
 *
 * Flags unknown model IDs, deprecated/retired models and entries whose provider
 * has no key. Never prints API keys or request URLs.
 */

import { parseChain } from "../src/lib/ai/providers";
import { chainEntryLabel } from "../src/lib/ai/providers";
import type { AiProviderId } from "../src/lib/ai/types";
import { loadProjectEnv, registryFromEnv } from "./lib/env";
import { fetchProviderModels, type ModelMeta } from "./lib/models";

type Status = "ok" | "unknown" | "deprecated" | "no-key";

type Row = {
  chain: "text" | "vision";
  entry: string;
  provider: AiProviderId;
  model: string;
  status: Status;
  note?: string;
};

async function main(): Promise<void> {
  loadProjectEnv();
  const registry = registryFromEnv();
  const catalogs = new Map<AiProviderId, ModelMeta[]>();

  for (const provider of ["groq", "nvidia", "openrouter"] as const) {
    if (!registry[provider]) continue;
    try {
      catalogs.set(provider, await fetchProviderModels(provider));
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      console.log(`${provider}: catalog unavailable (${message})`);
    }
  }

  const chains = {
    text: parseChain(process.env.AI_TEXT_CHAIN),
    vision: parseChain(process.env.AI_VISION_CHAIN),
  };

  const rows: Row[] = [];

  for (const chain of ["text", "vision"] as const) {
    for (const entry of chains[chain]) {
      const label = chainEntryLabel(entry);
      if (!registry[entry.provider]) {
        rows.push({ chain, entry: label, ...entry, status: "no-key" });
        continue;
      }

      const catalog = catalogs.get(entry.provider);
      if (!catalog) {
        rows.push({
          chain,
          entry: label,
          ...entry,
          status: "unknown",
          note: "catalog unavailable",
        });
        continue;
      }

      const match = catalog.find((model) => model.id === entry.model);
      if (!match) {
        rows.push({ chain, entry: label, ...entry, status: "unknown" });
      } else if (match.deprecated) {
        rows.push({ chain, entry: label, ...entry, status: "deprecated" });
      } else if (chain === "vision" && entry.provider === "openrouter" && !match.image) {
        rows.push({
          chain,
          entry: label,
          ...entry,
          status: "ok",
          note: "OpenRouter does not list image input",
        });
      } else {
        rows.push({ chain, entry: label, ...entry, status: "ok" });
      }
    }
  }

  if (rows.length === 0) {
    console.log("No chain entries configured (AI_TEXT_CHAIN / AI_VISION_CHAIN).");
    return;
  }

  const symbol: Record<Status, string> = {
    ok: "OK",
    unknown: "UNKNOWN",
    deprecated: "DEPRECATED",
    "no-key": "NO KEY",
  };

  console.log("chain   status      entry");
  console.log("-".repeat(72));
  for (const row of rows) {
    const note = row.note ? `  (${row.note})` : "";
    console.log(
      `${row.chain.padEnd(7)} ${symbol[row.status].padEnd(11)} ${row.entry}${note}`,
    );
  }

  const problems = rows.filter((row) => row.status !== "ok");
  console.log(
    `\n${rows.length - problems.length}/${rows.length} entries valid` +
      (problems.length > 0 ? ` — ${problems.length} need attention.` : "."),
  );

  if (problems.length > 0) {
    process.exitCode = 1;
  }
}

void main();
