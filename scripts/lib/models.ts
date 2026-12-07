/**
 * Shared model-catalog helpers for scripts.
 * Never prints or returns API keys.
 */

import { baseUrlFor, registryFromEnv } from "./env";
import type { AiProviderId } from "../../src/lib/ai/types";

type RawModel = {
  id?: unknown;
  name?: unknown;
  active?: unknown;
  deprecated?: unknown;
  pricing?: { prompt?: unknown; completion?: unknown };
  architecture?: {
    input_modalities?: unknown;
    modality?: unknown;
  };
};

export type ModelMeta = {
  id: string;
  free: boolean;
  image: boolean;
  deprecated: boolean;
};

function isFree(model: RawModel, id: string): boolean {
  if (id.endsWith(":free")) return true;
  const prompt = Number(model.pricing?.prompt ?? "1");
  const completion = Number(model.pricing?.completion ?? "1");
  return prompt === 0 && completion === 0;
}

function acceptsImage(model: RawModel): boolean {
  const inputs = model.architecture?.input_modalities;
  if (Array.isArray(inputs) && inputs.includes("image")) return true;
  const modality = model.architecture?.modality;
  return typeof modality === "string" && modality.includes("image");
}

function isDeprecated(model: RawModel, id: string): boolean {
  if (model.deprecated === true) return true;
  if (model.active === false) return true;
  return /deprecated|retired|legacy/i.test(`${id} ${String(model.name ?? "")}`);
}

export async function fetchProviderModels(
  provider: AiProviderId,
): Promise<ModelMeta[]> {
  const config = registryFromEnv()[provider];
  if (!config) return [];

  const response = await fetch(`${baseUrlFor(provider)}/models`, {
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      ...(provider === "openrouter"
        ? {
            "HTTP-Referer": process.env.AUTH_URL ?? "http://localhost:3000",
            "X-Title": "BiteWise",
          }
        : {}),
    },
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(`${provider} returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { data?: RawModel[] };
  const rows = Array.isArray(payload.data) ? payload.data : [];

  return rows
    .filter((model): model is RawModel & { id: string } => typeof model.id === "string")
    .map((model) => ({
      id: model.id,
      free: isFree(model, model.id),
      image: acceptsImage(model),
      deprecated: isDeprecated(model, model.id),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
