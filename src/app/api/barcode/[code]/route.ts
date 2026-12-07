import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  requireUserId,
  unauthorized,
} from "@/lib/api";
import {
  barcodeAnalysisSchema,
  barcodeCodeSchema,
  type BarcodeAnalysis,
  type BarcodeProduct,
  type BarcodeResponse,
} from "@/lib/schemas";
import { getProfile } from "@/lib/queries";
import { computeProfileHash } from "@/lib/profileHash";
import {
  CACHE_TTL,
  barcodeAiKey,
  cacheGetJson,
  cacheGetManyJson,
  cacheSetJson,
  consumeAiRateLimit,
  markMissing,
  offMissingKey,
  offProductKey,
} from "@/lib/redis";
import { fetchProduct } from "@/lib/openfoodfacts";
import { buildBarcodeMessages } from "@/lib/ai/prompts";
import { requestJson } from "@/lib/ai/chain";
import { readCachedAiResult, wrapAiResult } from "@/lib/ai/cache";
import {
  checkProductRules,
  mergeBarcodeAnalysis,
  rulesOnlyBarcodeAnalysis,
} from "@/lib/safety/rules";

export const maxDuration = 60;

function sleeping(
  reason: "rate_limit" | "quota" | "timeout" | "error",
  product: BarcodeProduct | null = null,
): NextResponse {
  return NextResponse.json<BarcodeResponse>({
    status: "sleeping",
    reason,
    product,
  });
}

async function recordScan(
  userId: string,
  barcode: string,
  product: BarcodeProduct,
  analysis: BarcodeAnalysis,
): Promise<void> {
  await prisma.scanHistory
    .create({
      data: {
        userId,
        barcode,
        productName: product.name.slice(0, 200),
        riskScore: Math.round(analysis.riskScore),
        verdict: analysis.verdict,
      },
    })
    .catch((error) => {
      console.error("api/barcode history write failed", error);
    });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const { code } = await params;
  const parsed = barcodeCodeSchema.safeParse(code);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  // §4 flow: auth -> rate limit -> rules -> L2 -> (L3) -> LLM. The rate limit
  // applies even to cache hits, matching the interaction endpoint.
  const limit = await consumeAiRateLimit(userId);
  if (!limit.allowed) return sleeping("rate_limit");

  try {
    return await handleBarcode(userId, parsed.data);
  } catch (error) {
    // Never surface a raw 500 from the AI surface.
    console.error("api/barcode GET failed", error);
    return sleeping("error");
  }
}

async function handleBarcode(
  userId: string,
  barcode: string,
): Promise<NextResponse> {
  // --- Product data (L2, shared across all users) -------------------------
  // One MGET for the product and its negative marker instead of two round-trips.
  const [cachedProduct, missingMarker] = await cacheGetManyJson<
    BarcodeProduct | number
  >([offProductKey(barcode), offMissingKey(barcode)]);
  let product = (cachedProduct as BarcodeProduct | null) ?? null;

  if (!product) {
    if (missingMarker !== null) {
      return NextResponse.json<BarcodeResponse>({ status: "not_found" });
    }

    const fetched = await fetchProduct(barcode);
    if (fetched.status === "not_found") {
      await markMissing(barcode);
      return NextResponse.json<BarcodeResponse>({ status: "not_found" });
    }
    if (fetched.status === "error") {
      return NextResponse.json<BarcodeResponse>({ status: "error" });
    }

    product = fetched.product;
    await cacheSetJson(offProductKey(barcode), product, CACHE_TTL.product);
  }

  // --- Personalised analysis ---------------------------------------------
  const profile = await getProfile(userId);
  const profileHash = computeProfileHash({
    medications: profile.medications,
    allergies: profile.allergies,
    sensitivities: profile.sensitivities,
  });
  const profileIncomplete =
    profile.medications.length === 0 &&
    profile.allergies.length === 0 &&
    profile.sensitivities.length === 0;

  const cacheKey = barcodeAiKey(barcode, profileHash);

  // Rule-based allergy and known-interaction alerts run first and do not
  // depend on any provider. They are merged into every result below.
  const ruleFindings = checkProductRules({
    product,
    profile: {
      medications: profile.medications,
      allergies: profile.allergies,
      sensitivities: profile.sensitivities,
    },
  });

  // L2 exact. Barcode answers are product-specific, so we deliberately do not
  // use L3 semantic similarity here: a near-match on name/ingredients could
  // return an analysis for a different product, which is unsafe for allergies.
  const exact = await cacheGetJson<unknown>(cacheKey);
  if (exact !== null) {
    const cached = readCachedAiResult(exact, barcodeAnalysisSchema);
    if (cached) {
      return NextResponse.json<BarcodeResponse>({
        status: "ok",
        cached: true,
        product,
        analysis: mergeBarcodeAnalysis(cached.data, ruleFindings),
        profileIncomplete,
        source: cached.source,
      });
    }
  }

  const result = await requestJson({
    messages: buildBarcodeMessages({
      barcode: product.barcode,
      productName: product.name,
      brand: product.brand,
      ingredientsText: product.ingredientsText,
      allergens: product.allergens,
      additives: product.additives,
      nutriments: product.nutriments,
      nutriscore: product.nutriscore,
      nova: product.nova,
      medications: profile.medications,
      allergies: profile.allergies,
      sensitivities: profile.sensitivities,
    }),
    schema: barcodeAnalysisSchema,
    schemaName: "barcode",
  });

  if (result.status === "sleeping") {
    // A rule alert is a safety finding. If one exists, return it instead of
    // hiding it behind the sleeping card. The result is not cached, so the AI
    // is retried on the next scan once a provider recovers.
    if (ruleFindings.length > 0) {
      const analysis = rulesOnlyBarcodeAnalysis(ruleFindings);
      await recordScan(userId, barcode, product, analysis);
      return NextResponse.json<BarcodeResponse>({
        status: "ok",
        cached: false,
        product,
        analysis,
        profileIncomplete,
        source: { provider: "rules", model: "local" },
        aiUnavailable: true,
      });
    }
    return sleeping(result.reason, product);
  }

  const analysis = mergeBarcodeAnalysis(result.data, ruleFindings);
  const source = result.source ?? null;
  await cacheSetJson(cacheKey, wrapAiResult(analysis, source), CACHE_TTL.ai);

  // Persist the scan for the dashboard. Written only on a fresh analysis, so a
  // cache hit does not create a duplicate row.
  await recordScan(userId, barcode, product, analysis);

  return NextResponse.json<BarcodeResponse>({
    status: "ok",
    cached: false,
    product,
    analysis,
    profileIncomplete,
    source,
  });
}
