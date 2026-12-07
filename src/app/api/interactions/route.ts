import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, firstZodMessage, requireUserId, unauthorized } from "@/lib/api";
import {
  interactionRequestSchema,
  interactionResultSchema,
  visionExtractionSchema,
  type InteractionResponse,
  type InteractionResult,
} from "@/lib/schemas";
import { getProfile } from "@/lib/queries";
import { computeProfileHash } from "@/lib/profileHash";
import {
  CACHE_TTL,
  cacheGetJson,
  cacheSetJson,
  consumeAiRateLimit,
  interactionAiKey,
} from "@/lib/redis";
import {
  buildInteractionMessages,
  buildVisionMessages,
} from "@/lib/ai/prompts";
import { createEmbedding } from "@/lib/ai/openrouter";
import { requestJson } from "@/lib/ai/chain";
import { readCachedAiResult, wrapAiResult } from "@/lib/ai/cache";
import { env } from "@/lib/env";
import {
  checkFoodRules,
  mergeInteractionResult,
  rulesOnlyInteractionResult,
} from "@/lib/safety/rules";
import { findSimilarInteraction, storeInteractionEmbedding } from "@/lib/vector";

export const maxDuration = 60;

function sleeping(
  reason: "rate_limit" | "quota" | "timeout" | "error",
): NextResponse {
  return NextResponse.json<InteractionResponse>({
    status: "sleeping",
    reason,
  });
}

async function recordHistory(
  userId: string,
  foodName: string,
  riskLevel: InteractionResult["riskLevel"],
): Promise<void> {
  await prisma.interactionHistory
    .create({
      data: {
        userId,
        foodQuery: foodName.slice(0, 300),
        riskLevel,
      },
    })
    .catch((error) => {
      console.error("api/interactions history write failed", error);
    });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  // Cheap guard before parsing: reject oversized bodies without buffering them.
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 2_000_000) {
    return badRequest("That photo is too large — try a smaller one.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = interactionRequestSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  // §4 flow: auth -> rules -> rate limit -> Redis -> pgvector -> LLM.
  // The rate limit runs inside `handleCheck` so a text check answered purely by
  // the rule engine never touches Redis or a provider.
  try {
    return await handleCheck(userId, parsed.data);
  } catch (error) {
    // The AI surface never returns a raw 500; any unexpected failure becomes the
    // sleeping state so the UI always has something friendly to render.
    console.error("api/interactions POST failed", error);
    return sleeping("error");
  }
}

async function handleCheck(
  userId: string,
  input: { mode: "text"; food: string } | { mode: "photo"; image: string },
): Promise<NextResponse> {
  const deadline = Date.now() + env.AI_TOTAL_BUDGET_MS;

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

  let foodName: string;
  let ingredients: string[] = [];

  if (input.mode === "photo") {
    // Vision is the only way to learn the food name, so it has to run before
    // the rules in photo mode. It is an AI call, so apply the limit first.
    const visionLimit = await consumeAiRateLimit(userId);
    if (!visionLimit.allowed) return sleeping("rate_limit");

    const vision = await requestJson({
      messages: buildVisionMessages(input.image),
      schema: visionExtractionSchema,
      schemaName: "vision",
      kind: "vision",
      deadline,
    });
    if (vision.status === "sleeping") return sleeping(vision.reason);
    foodName = vision.data.dishName;
    ingredients = vision.data.ingredients;
  } else {
    foodName = input.food;
  }

  const cacheQuery = [foodName, ...ingredients].join(" ").trim();
  const cacheKey = interactionAiKey(cacheQuery, profileHash);

  // Rule-based checks always run first and never depend on a provider.
  const rules = checkFoodRules({
    foodName,
    ingredients,
    profile: {
      medications: profile.medications,
      allergies: profile.allergies,
      sensitivities: profile.sensitivities,
    },
  });

  // A rule-level AVOID (allergy or HIGH known interaction) is final. Do not
  // spend a provider call on something the deterministic check already caught.
  if (rules.riskLevel === "AVOID") {
    // Purely rule-based answer: no provider call and deliberately no Redis
    // call. It is cheap and deterministic, so it does not need caching.
    const data = rulesOnlyInteractionResult(rules);
    const source = { provider: "rules", model: "local" } as const;
    await recordHistory(userId, foodName, data.riskLevel);

    return NextResponse.json<InteractionResponse>({
      status: "ok",
      data,
      cached: false,
      foodName,
      ingredients,
      profileIncomplete,
      source,
    });
  }

  // Everything below can call the provider, so text mode applies the limit now.
  // Photo mode already applied it before the vision call.
  if (input.mode === "text") {
    const limit = await consumeAiRateLimit(userId);
    if (!limit.allowed) return sleeping("rate_limit");
  }

  // L2 — exact cache.
  const exact = await cacheGetJson<unknown>(cacheKey);
  if (exact !== null) {
    const cached = readCachedAiResult(exact, interactionResultSchema);
    if (cached) {
      return NextResponse.json<InteractionResponse>({
        status: "ok",
        data: mergeInteractionResult(cached.data, rules),
        cached: true,
        foodName,
        ingredients,
        profileIncomplete,
        source: cached.source,
      });
    }
  }

  // L3 — semantic cache. Embedding is optional; when it fails, skip L3 silently.
  const embeddingText = [foodName, ...ingredients].join("\n");
  const embedding = await createEmbedding(embeddingText);
  if (embedding) {
    const similar = await findSimilarInteraction(embedding, profileHash);
    if (similar) {
      const cached = readCachedAiResult(similar.result, interactionResultSchema);
      if (cached) {
        return NextResponse.json<InteractionResponse>({
          status: "ok",
          data: mergeInteractionResult(cached.data, rules),
          cached: true,
          foodName,
          ingredients,
          profileIncomplete,
          source: cached.source,
        });
      }
    }
  }

  // LLM through the ordered provider chain.
  const result = await requestJson({
    messages: buildInteractionMessages({
      foodName,
      ingredients,
      medications: profile.medications,
      allergies: profile.allergies,
      sensitivities: profile.sensitivities,
    }),
    schema: interactionResultSchema,
    schemaName: "interaction",
    deadline,
  });

  if (result.status === "sleeping") {
    // Do not hide deterministic safety findings just because the provider is
    // down. With no rule findings there is nothing useful to show, so the UI
    // gets the friendly sleeping card.
    if (rules.findings.length > 0) {
      const data = rulesOnlyInteractionResult(rules, { aiUnavailable: true });
      await recordHistory(userId, foodName, data.riskLevel);
      return NextResponse.json<InteractionResponse>({
        status: "ok",
        data,
        cached: false,
        foodName,
        ingredients,
        profileIncomplete,
        source: { provider: "rules", model: "local" },
        aiUnavailable: true,
      });
    }
    return sleeping(result.reason);
  }

  const merged = mergeInteractionResult(result.data, rules);
  const source = result.source ?? null;

  // Write back to L2 (and L3 when embeddings are configured). Failures here are
  // already swallowed by the cache helpers and must not fail the request.
  await cacheSetJson(cacheKey, wrapAiResult(merged, source), CACHE_TTL.ai);
  if (embedding) {
    await storeInteractionEmbedding({
      key: cacheKey,
      profileHash,
      embedding,
      result: wrapAiResult(merged, source),
    });
  }

  // Persist the check for the dashboard/history. Never store profile details.
  await recordHistory(userId, foodName, merged.riskLevel);

  return NextResponse.json<InteractionResponse>({
    status: "ok",
    data: merged,
    cached: false,
    foodName,
    ingredients,
    profileIncomplete,
    source: result.source ?? null,
  });
}
