import "server-only";
import { env } from "@/lib/env";
import type {
  BarcodeNutrition,
  BarcodeProduct,
  MacroValues,
} from "@/lib/schemas";

/**
 * Open Food Facts (v2) client.
 *
 * - Always sends the descriptive `OFF_USER_AGENT` header; OFF rejects or
 *   throttles requests without one.
 * - Distinguishes "product not found" (cacheable negative) from "the request
 *   failed" (do not cache).
 * - Never throws: the caller gets a discriminated result and can show a
 *   friendly empty state.
 */

const API_BASE = "https://world.openfoodfacts.org/api/v2/product";
const TIMEOUT_MS = 10_000;

const FIELDS = [
  "product_name",
  "generic_name",
  "brands",
  "image_front_url",
  "image_url",
  "ingredients_text",
  "allergens_tags",
  "additives_tags",
  "nutriments",
  "nutriscore_grade",
  "nova_group",
  "serving_quantity",
  "serving_size",
  "product_quantity",
  "quantity",
].join(",");

export type OffNutrition = BarcodeNutrition;
export type OffProduct = BarcodeProduct;

export type OffResult =
  | { status: "found"; product: OffProduct }
  | { status: "not_found" }
  | { status: "error" };

type OffRawProduct = {
  product_name?: unknown;
  generic_name?: unknown;
  brands?: unknown;
  image_front_url?: unknown;
  image_url?: unknown;
  ingredients_text?: unknown;
  allergens_tags?: unknown;
  additives_tags?: unknown;
  nutriments?: unknown;
  nutriscore_grade?: unknown;
  nova_group?: unknown;
  serving_quantity?: unknown;
  serving_size?: unknown;
  product_quantity?: unknown;
  quantity?: unknown;
};

type OffRawResponse = {
  status?: unknown;
  product?: OffRawProduct;
};

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** `en:milk` / `en:soy-lecithin` -> `milk` / `soy lecithin`. */
function prettyTag(value: string): string {
  const withoutLang = value.replace(/^[a-z]{2}:/i, "");
  const withoutPrefix = withoutLang.replace(/^e-?(\d+[a-z]?)$/i, "E$1");
  return withoutPrefix
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const pretty = prettyTag(item);
    const key = pretty.toLowerCase();
    if (!pretty || seen.has(key)) continue;
    seen.add(key);
    result.push(pretty);
  }
  return result.slice(0, 50);
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function num(nutriments: Record<string, unknown>, key: string): number {
  return asNumber(nutriments[key]) ?? 0;
}

function buildNutrition(
  nutriments: Record<string, unknown>,
  servingGrams: number | null,
): OffNutrition {
  const per100g: MacroValues = {
    calories: round(num(nutriments, "energy-kcal_100g")),
    protein: round(num(nutriments, "proteins_100g")),
    carbs: round(num(nutriments, "carbohydrates_100g")),
    fat: round(num(nutriments, "fat_100g")),
  };

  const servingLabel =
    asString(nutriments.__serving_label) ??
    (servingGrams !== null ? `${round(servingGrams)} g` : null);

  let perServing: MacroValues | null = null;
  if (servingGrams !== null && servingGrams > 0) {
    const factor = servingGrams / 100;
    perServing = {
      calories: round(per100g.calories * factor),
      protein: round(per100g.protein * factor),
      carbs: round(per100g.carbs * factor),
      fat: round(per100g.fat * factor),
    };
  } else if (
    asNumber(nutriments["energy-kcal_serving"]) !== null ||
    asNumber(nutriments["proteins_serving"]) !== null
  ) {
    perServing = {
      calories: round(num(nutriments, "energy-kcal_serving")),
      protein: round(num(nutriments, "proteins_serving")),
      carbs: round(num(nutriments, "carbohydrates_serving")),
      fat: round(num(nutriments, "fat_serving")),
    };
  }

  return { per100g, perServing, servingLabel };
}

const NUTRIENT_KEYS = [
  "energy-kcal_100g",
  "fat_100g",
  "saturated-fat_100g",
  "carbohydrates_100g",
  "sugars_100g",
  "fiber_100g",
  "proteins_100g",
  "salt_100g",
  "sodium_100g",
] as const;

function curateNutriments(raw: Record<string, unknown>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of NUTRIENT_KEYS) {
    const value = asNumber(raw[key]);
    if (value !== null) result[key] = value;
  }
  return result;
}

function mapProduct(
  barcode: string,
  raw: OffRawProduct,
): OffProduct | null {
  const name =
    asString(raw.product_name) ??
    asString(raw.generic_name) ??
    null;

  const rawNutriments =
    raw.nutriments && typeof raw.nutriments === "object"
      ? (raw.nutriments as Record<string, unknown>)
      : {};

  const servingGrams = asNumber(raw.serving_quantity);
  const servingSize = asString(raw.serving_size);
  const nutrimentsWithServing = servingSize
    ? { ...rawNutriments, __serving_label: servingSize }
    : rawNutriments;

  const nutriscoreRaw = asString(raw.nutriscore_grade)?.toLowerCase() ?? null;
  const nutriscore =
    nutriscoreRaw && /^[a-e]$/.test(nutriscoreRaw)
      ? nutriscoreRaw.toUpperCase()
      : null;

  const novaRaw = asNumber(raw.nova_group);
  const nova =
    novaRaw !== null && novaRaw >= 1 && novaRaw <= 4 ? Math.round(novaRaw) : null;

  // A product with no name and no ingredients is not useful to score.
  const ingredientsText = asString(raw.ingredients_text);
  if (!name && !ingredientsText) return null;

  return {
    barcode,
    name: name ?? `Product ${barcode}`,
    brand: asString(raw.brands),
    imageUrl: asString(raw.image_front_url) ?? asString(raw.image_url),
    ingredientsText,
    allergens: toStringList(raw.allergens_tags),
    additives: toStringList(raw.additives_tags),
    nutriments: curateNutriments(rawNutriments),
    nutriscore,
    nova,
    nutrition: buildNutrition(nutrimentsWithServing, servingGrams),
  };
}

/**
 * Fetch a product by barcode. `not_found` is safe to cache; `error` (network,
 * timeout, malformed JSON, 5xx) is not.
 */
export async function fetchProduct(barcode: string): Promise<OffResult> {
  const url = `${API_BASE}/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": env.OFF_USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (response.status === 404) return { status: "not_found" };
    if (!response.ok) return { status: "error" };

    const json = (await response.json()) as OffRawResponse;
    const status = asNumber(json.status);
    if (status !== 1 || !json.product) return { status: "not_found" };

    const product = mapProduct(barcode, json.product);
    if (!product) return { status: "not_found" };

    return { status: "found", product };
  } catch {
    // Timeout, DNS, aborted request, bad JSON — all treated as a soft failure.
    return { status: "error" };
  } finally {
    clearTimeout(timer);
  }
}
