import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { badRequest, firstZodMessage, requireUserId, unauthorized } from "@/lib/api";
import {
  interactionRequestSchema,
  interactionResultSchema,
  visionExtractionSchema,
  type InteractionResponse,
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
import { createEmbedding, requestJson } from "@/lib/ai/openrouter";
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

  // §4 flow: auth -> rate limit -> Redis -> pgvector -> LLM.
  const limit = await consumeAiRateLimit(userId);
  if (!limit.allowed) return sleeping("rate_limit");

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
    const vision = await requestJson({
      messages: buildVisionMessages(input.image),
      schema: visionExtractionSchema,
      schemaName: "vision",
    });
    if (vision.status === "sleeping") return sleeping(vision.reason);
    foodName = vision.data.dishName;
    ingredients = vision.data.ingredients;
  } else {
    foodName = input.food;
  }

  const cacheQuery = [foodName, ...ingredients].join(" ").trim();
  const cacheKey = interactionAiKey(cacheQuery, profileHash);

  // L2 — exact cache.
  const exact = await cacheGetJson<unknown>(cacheKey);
  if (exact !== null) {
    const validated = interactionResultSchema.safeParse(exact);
    if (validated.success) {
      return NextResponse.json<InteractionResponse>({
        status: "ok",
        data: validated.data,
        cached: true,
        foodName,
        ingredients,
        profileIncomplete,
      });
    }
  }

  // L3 — semantic cache. Embedding is optional; when it fails, skip L3 silently.
  const embeddingText = [foodName, ...ingredients].join("\n");
  const embedding = await createEmbedding(embeddingText);
  if (embedding) {
    const similar = await findSimilarInteraction(embedding, profileHash);
    if (similar) {
      const validated = interactionResultSchema.safeParse(similar.result);
      if (validated.success) {
        return NextResponse.json<InteractionResponse>({
          status: "ok",
          data: validated.data,
          cached: true,
          foodName,
          ingredients,
          profileIncomplete,
        });
      }
    }
  }

  // LLM.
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
  });
  if (result.status === "sleeping") return sleeping(result.reason);

  // Write back to L2 (and L3 when embeddings are configured). Failures here are
  // already swallowed by the cache helpers and must not fail the request.
  await cacheSetJson(cacheKey, result.data, CACHE_TTL.ai);
  if (embedding) {
    await storeInteractionEmbedding({
      key: cacheKey,
      profileHash,
      embedding,
      result: result.data,
    });
  }

  // Persist the check for the dashboard/history. Never store profile details.
  await prisma.interactionHistory
    .create({
      data: {
        userId,
        foodQuery: foodName.slice(0, 300),
        riskLevel: result.data.riskLevel,
      },
    })
    .catch((error) => {
      console.error("api/interactions history write failed", error);
    });

  return NextResponse.json<InteractionResponse>({
    status: "ok",
    data: result.data,
    cached: false,
    foodName,
    ingredients,
    profileIncomplete,
  });
}
