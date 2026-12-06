import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  badRequest,
  firstZodMessage,
  requireUserId,
  serverError,
  unauthorized,
} from "@/lib/api";
import { nutritionActionSchema } from "@/lib/schemas";
import { startOfUtcDay } from "@/lib/dates";
import { getNutritionSnapshot } from "@/lib/queries";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  try {
    return NextResponse.json(await getNutritionSnapshot(userId));
  } catch (error) {
    console.error("api/nutrition GET failed", error);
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

  const parsed = nutritionActionSchema.safeParse(body);
  if (!parsed.success) return badRequest(firstZodMessage(parsed.error));

  const action = parsed.data;

  try {
    switch (action.action) {
      case "log_meal": {
        await prisma.foodLog.create({
          data: { userId, ...action.meal, source: "MANUAL" },
        });
        break;
      }
      case "log_scan": {
        await prisma.foodLog.create({
          data: { userId, ...action.meal, source: "SCANNER" },
        });
        break;
      }
      case "log_template": {
        const template = await prisma.mealTemplate.findFirst({
          where: { id: action.templateId, userId },
        });
        if (!template) return badRequest("That meal template no longer exists.");
        await prisma.foodLog.create({
          data: {
            userId,
            name: template.name,
            calories: template.calories,
            protein: template.protein,
            carbs: template.carbs,
            fat: template.fat,
            source: "TEMPLATE",
          },
        });
        break;
      }
      case "create_template": {
        await prisma.mealTemplate.create({
          data: { userId, ...action.meal },
        });
        break;
      }
      case "delete_template": {
        await prisma.mealTemplate.deleteMany({
          where: { id: action.templateId, userId },
        });
        break;
      }
      case "delete_meal": {
        await prisma.foodLog.deleteMany({
          where: { id: action.id, userId },
        });
        break;
      }
      case "add_supplement": {
        await prisma.supplement.upsert({
          where: { userId_name: { userId, name: action.name } },
          update: {},
          create: { userId, name: action.name },
        });
        break;
      }
      case "delete_supplement": {
        await prisma.supplement.deleteMany({
          where: { id: action.id, userId },
        });
        break;
      }
      case "toggle_supplement": {
        const supplement = await prisma.supplement.findFirst({
          where: { id: action.id, userId },
          select: { id: true },
        });
        if (!supplement) return badRequest("That supplement no longer exists.");

        const date = startOfUtcDay();
        await prisma.supplementLog.upsert({
          where: {
            supplementId_date: { supplementId: supplement.id, date },
          },
          update: { taken: action.taken },
          create: {
            userId,
            supplementId: supplement.id,
            date,
            taken: action.taken,
          },
        });
        break;
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`api/nutrition POST (${action.action}) failed`, error);
    return serverError();
  }
}
