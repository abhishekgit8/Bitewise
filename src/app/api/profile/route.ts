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
    const input = parsed.data;

    const medications =
      input.medications !== undefined
        ? dedupeList(input.medications)
        : current.medications;
    const allergies =
      input.allergies !== undefined
        ? dedupeList(input.allergies)
        : current.allergies;
    const sensitivities =
      input.sensitivities !== undefined
        ? dedupeList(input.sensitivities)
        : current.sensitivities;
    const profileHash = computeProfileHash({
      medications,
      allergies,
      sensitivities,
    });

    const goals = input.goals ?? {};
    const weightChangedTo =
      input.weightKg !== undefined &&
      input.weightKg !== null &&
      input.weightKg !== current.weightKg
        ? input.weightKg
        : null;

    const profile = await prisma.healthProfile.update({
      where: { userId },
      data: {
        medications,
        allergies,
        sensitivities,
        profileHash,
        ...(input.userMode !== undefined ? { userMode: input.userMode } : {}),
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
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

    let name: string | null = null;
    if (input.name !== undefined) {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { name: input.name },
        select: { name: true },
      });
      name = updated.name;
    } else {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      name = user?.name ?? null;
    }

    if (weightChangedTo !== null) {
      await prisma.weightLog.create({
        data: { userId, weightKg: weightChangedTo },
      });
    }

    return NextResponse.json({
      ...(await getProfile(userId)),
      name,
      profileHash: profile.profileHash,
    });
  } catch (error) {
    console.error("api/profile PUT failed", error);
    return serverError();
  }
}
