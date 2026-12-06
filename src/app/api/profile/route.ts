import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  requireUserId,
  serverError,
  unauthorized,
} from "@/lib/api";
import { profileUpdateSchema } from "@/lib/schemas";
import { computeProfileHash, dedupeList } from "@/lib/profileHash";
import { ensureProfile, getProfile } from "@/lib/queries";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  try {
    return NextResponse.json(await getProfile(userId));
  } catch (error) {
    console.error("api/profile GET failed", error);
    return serverError();
  }
}

export async function PUT(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  try {
    const current = await ensureProfile(userId);

    const medications =
      parsed.data.medications !== undefined
        ? dedupeList(parsed.data.medications)
        : current.medications;
    const allergies =
      parsed.data.allergies !== undefined
        ? dedupeList(parsed.data.allergies)
        : current.allergies;
    const sensitivities =
      parsed.data.sensitivities !== undefined
        ? dedupeList(parsed.data.sensitivities)
        : current.sensitivities;
    const profileHash = computeProfileHash({
      medications,
      allergies,
      sensitivities,
    });

    const goals = parsed.data.goals ?? {};
    const profile = await prisma.healthProfile.update({
      where: { userId },
      data: {
        medications,
        allergies,
        sensitivities,
        profileHash,
        ...(goals.calorieGoal !== undefined
          ? { calorieGoal: goals.calorieGoal }
          : {}),
        ...(goals.proteinGoal !== undefined
          ? { proteinGoal: goals.proteinGoal }
          : {}),
        ...(goals.carbsGoal !== undefined ? { carbsGoal: goals.carbsGoal } : {}),
        ...(goals.fatGoal !== undefined ? { fatGoal: goals.fatGoal } : {}),
        ...(goals.hydrationGoalMl !== undefined
          ? { hydrationGoalMl: goals.hydrationGoalMl }
          : {}),
      },
    });

    return NextResponse.json({
      medications: profile.medications,
      allergies: profile.allergies,
      sensitivities: profile.sensitivities,
      profileHash: profile.profileHash,
      goals: {
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.proteinGoal,
        carbsGoal: profile.carbsGoal,
        fatGoal: profile.fatGoal,
        hydrationGoalMl: profile.hydrationGoalMl,
      },
    });
  } catch (error) {
    console.error("api/profile PUT failed", error);
    return serverError();
  }
}
