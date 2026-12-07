import type {
  AiProviderId,
  ChainEntry,
  ProviderConfig,
  ProviderRegistry,
} from "./types";

/**
 * Pure provider registry + chain parsing.
 *
 * No `env` / `server-only` imports here: the benchmark script and any future
 * client-safe diagnostics can reuse exactly the same parsing rules.
 */

export const PROVIDER_IDS = ["groq", "nvidia", "openrouter"] as const;

export const DEFAULT_BASE_URLS: Record<AiProviderId, string> = {
  groq: "https://api.groq.com/openai/v1",
  nvidia: "https://integrate.api.nvidia.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

export type ProviderEnv = {
  GROQ_API_KEY?: string;
  GROQ_BASE_URL?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_BASE_URL?: string;
};

function isProviderId(value: string): value is AiProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

function cleanBaseUrl(
  value: string | undefined,
  fallback: string,
): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0
    ? trimmed.replace(/\/+$/, "")
    : fallback;
}

function cleanKey(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Build the registry from env-like values. A provider is skipped entirely when
 * its API key is empty, so a half-configured provider can never be selected.
 */
export function buildProviderRegistry(input: ProviderEnv): ProviderRegistry {
  const registry: ProviderRegistry = {};

  const groqKey = cleanKey(input.GROQ_API_KEY);
  if (groqKey) {
    registry.groq = {
      id: "groq",
      baseUrl: cleanBaseUrl(input.GROQ_BASE_URL, DEFAULT_BASE_URLS.groq),
      apiKey: groqKey,
    };
  }

  const nvidiaKey = cleanKey(input.NVIDIA_API_KEY);
  if (nvidiaKey) {
    registry.nvidia = {
      id: "nvidia",
      baseUrl: cleanBaseUrl(input.NVIDIA_BASE_URL, DEFAULT_BASE_URLS.nvidia),
      apiKey: nvidiaKey,
    };
  }

  const openrouterKey = cleanKey(input.OPENROUTER_API_KEY);
  if (openrouterKey) {
    registry.openrouter = {
      id: "openrouter",
      baseUrl: cleanBaseUrl(
        input.OPENROUTER_BASE_URL,
        DEFAULT_BASE_URLS.openrouter,
      ),
      apiKey: openrouterKey,
    };
  }

  return registry;
}

/**
 * Parse an ordered `provider:model,provider:model` list.
 *
 * - Provider names are case-insensitive.
 * - Everything after the first `:` is the model id, so ids like
 *   `openrouter:meta-llama/llama-3.1-8b-instruct:free` survive intact.
 * - Unknown providers and empty entries are skipped rather than throwing, so a
 *   typo degrades to the next working entry instead of taking the feature down.
 */
export function parseChain(raw: string | null | undefined): ChainEntry[] {
  if (!raw) return [];

  const seen = new Set<string>();
  const entries: ChainEntry[] = [];

  for (const candidate of raw.split(",")) {
    const value = candidate.trim();
    if (!value) continue;

    const separator = value.indexOf(":");
    if (separator <= 0 || separator === value.length - 1) continue;

    const provider = value.slice(0, separator).trim().toLowerCase();
    const model = value.slice(separator + 1).trim();
    if (!isProviderId(provider) || !model) continue;

    const key = `${provider}:${model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ provider, model });
  }

  return entries;
}

export type ResolveChainOptions = {
  raw: string | undefined;
  registry: ProviderRegistry;
  /** Model used for the backward-compatible OpenRouter-only default. */
  fallbackModel: string;
};

/**
 * Resolve a configured chain against the registry.
 *
 * - An explicit chain is filtered to providers that actually have a key.
 * - When no chain is configured at all, fall back to OpenRouter with the
 *   legacy `OPENROUTER_MODEL` so existing deployments keep working.
 * - When a chain was configured but every entry was skipped, return an empty
 *   chain: silently switching to another provider would hide a config mistake.
 */
export function resolveChain({
  raw,
  registry,
  fallbackModel,
}: ResolveChainOptions): ChainEntry[] {
  const hasExplicitChain = Boolean(raw && raw.trim().length > 0);

  if (hasExplicitChain) {
    return parseChain(raw).filter((entry) => registry[entry.provider]);
  }

  if (registry.openrouter && fallbackModel.trim().length > 0) {
    return [{ provider: "openrouter", model: fallbackModel.trim() }];
  }

  return [];
}

/** Human-readable entry label used in logs/benchmarks (never contains a key). */
export function chainEntryLabel(entry: ChainEntry): string {
  return `${entry.provider}:${entry.model}`;
}

export function providerConfigFor(
  registry: ProviderRegistry,
  provider: AiProviderId,
): ProviderConfig | undefined {
  return registry[provider];
}
