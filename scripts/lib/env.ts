/**
 * Shared helpers for developer scripts.
 *
 * Loads `.env.local` then `.env` (existing process env wins) and exposes the
 * provider registry. `scripts/` code must never print an API key.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildProviderRegistry,
  DEFAULT_BASE_URLS,
} from "../../src/lib/ai/providers";
import type { AiProviderId, ProviderRegistry } from "../../src/lib/ai/types";

export function loadEnvFile(path: string): void {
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

export function loadProjectEnv(): void {
  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));
}

export function registryFromEnv(): ProviderRegistry {
  return buildProviderRegistry({
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_BASE_URL: process.env.GROQ_BASE_URL,
    NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
    NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENROUTER_BASE_URL: process.env.OPENROUTER_BASE_URL,
  });
}

export function configuredProviders(): AiProviderId[] {
  const registry = registryFromEnv();
  return (Object.keys(registry) as AiProviderId[]).filter(
    (id) => registry[id] !== undefined,
  );
}

export function baseUrlFor(provider: AiProviderId): string {
  return registryFromEnv()[provider]?.baseUrl ?? DEFAULT_BASE_URLS[provider];
}
