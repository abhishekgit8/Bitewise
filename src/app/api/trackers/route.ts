import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  requireUserId,
  serverError,
  unauthorized,
} from "@/lib/api";
import { trackerActionSchema } from "@/lib/schemas";
import { getTrackerSnapshot } from "@/lib/queries";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  try {
    return NextResponse.json(await getTrackerSnapshot(userId));
  } catch (error) {
    console.error("api/trackers GET failed", error);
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

  const parsed = trackerActionSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  const action = parsed.data;

  try {
    switch (action.type) {
      case "water": {
        await prisma.hydrationLog.create({
          data: { userId, amountMl: action.amountMl },
        });
        break;
      }
      case "sleep": {
        await prisma.sleepLog.create({
          data: { userId, hours: action.hours, energy: action.energy },
        });
        break;
      }
      case "weight": {
        await prisma.weightLog.create({
          data: { userId, weightKg: action.weightKg },
        });
        break;
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`api/trackers POST (${action.type}) failed`, error);
    return serverError();
  }
}
