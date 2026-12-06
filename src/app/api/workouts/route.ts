import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  requireUserId,
  serverError,
  unauthorized,
} from "@/lib/api";
import { workoutSchema } from "@/lib/schemas";
import { getWorkoutSnapshot } from "@/lib/queries";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  try {
    return NextResponse.json(await getWorkoutSnapshot(userId));
  } catch (error) {
    console.error("api/workouts GET failed", error);
    return serverError();
  }
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const parsed = workoutSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  try {
    const log = await prisma.workoutLog.create({
      data: {
        userId,
        exercise: parsed.data.exercise,
        reps: parsed.data.reps ?? null,
        sets: parsed.data.sets ?? null,
        durationSec: parsed.data.durationSec ?? null,
        distanceKm: parsed.data.distanceKm ?? null,
      },
    });
    return NextResponse.json({ ok: true, id: log.id });
  } catch (error) {
    console.error("api/workouts POST failed", error);
    return serverError();
  }
}

export async function DELETE(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("Missing workout id");

  try {
    const result = await prisma.workoutLog.deleteMany({ where: { id, userId } });
    return NextResponse.json({ ok: true, deleted: result.count });
  } catch (error) {
    console.error("api/workouts DELETE failed", error);
    return serverError();
  }
}
