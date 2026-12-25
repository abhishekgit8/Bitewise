import { z } from "zod";
import type { AiSource } from "./ai/types";
import { USER_MODES } from "./userMode";

/**
 * Shared request schemas. Imported by both the route handlers (validation) and
 * client components (types/limits), so the two can never drift.
 */
export const EXERCISES = [
  "push-ups",
  "pull-ups",
  "chin-ups",
  "sit-ups",
  "jumping jacks",
  "running",
] as const;

export type Exercise = (typeof EXERCISES)[number];

const tagList = z
  .array(z.string().trim().min(1, "Tags cannot be empty").max(120))
  .max(50, "That's a lot of entries — 50 max");

export const goalsSchema = z.object({
  calorieGoal: z.number().int().min(500).max(10000),
  proteinGoal: z.number().int().min(0).max(1000),
  carbsGoal: z.number().int().min(0).max(1500),
  fatGoal: z.number().int().min(0).max(500),
  hydrationGoalMl: z.number().int().min(250).max(10000),
});

export type Goals = z.infer<typeof goalsSchema>;

export const DEFAULT_GOALS: Goals = {
  calorieGoal: 2000,
  proteinGoal: 120,
  carbsGoal: 250,
  fatGoal: 70,
  hydrationGoalMl: 2500,
};

export const userModeSchema = z.enum(USER_MODES);

export const profileUpdateSchema = z.object({
  // Lists are optional so the goals editor can update only goals; the route
  // merges with the stored profile and recomputes the hash over the result.
  name: z.string().trim().min(1, "Name cannot be empty").max(80).optional(),
  userMode: userModeSchema.optional(),
  heightCm: z
    .number()
    .min(50, "Height must be at least 50 cm")
    .max(260, "Height must be at most 260 cm")
    .nullable()
    .optional(),
  weightKg: z
    .number()
    .min(20, "Weight must be at least 20 kg")
    .max(400, "Weight must be at most 400 kg")
    .nullable()
    .optional(),
  medications: tagList.optional(),
  allergies: tagList.optional(),
  sensitivities: tagList.optional(),
  goals: goalsSchema.partial().optional(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

const emailSchema = z
  .string()
  .trim()
  .max(254, "Email is too long")
  .email("Enter a valid email address")
  .transform((value) => value.toLowerCase());

const newPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Password is too long")
  .refine((value) => /[A-Za-z]/.test(value), {
    message: "Include at least one letter",
  })
  .refine((value) => /\d/.test(value), {
    message: "Include at least one number",
  });

export const signUpSchema = z.object({
  name: z.string().trim().max(80, "Name is too long").optional(),
  email: emailSchema,
  password: newPasswordSchema,
});

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
});

export type SignInInput = z.infer<typeof signInSchema>;

const macrosSchema = z.object({
  name: z.string().trim().min(1, "Give the meal a name").max(120),
  calories: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(1000),
  fat: z.number().min(0).max(1000),
});

export type Macros = z.infer<typeof macrosSchema>;

export const nutritionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("log_meal"), meal: macrosSchema }),
  z.object({ action: z.literal("log_scan"), meal: macrosSchema }),
  z.object({ action: z.literal("log_template"), templateId: z.string().min(1) }),
  z.object({ action: z.literal("create_template"), meal: macrosSchema }),
  z.object({
    action: z.literal("delete_template"),
    templateId: z.string().min(1),
  }),
  z.object({ action: z.literal("delete_meal"), id: z.string().min(1) }),
  z.object({
    action: z.literal("add_supplement"),
    name: z.string().trim().min(1, "Name the supplement").max(120),
  }),
  z.object({ action: z.literal("delete_supplement"), id: z.string().min(1) }),
  z.object({
    action: z.literal("toggle_supplement"),
    id: z.string().min(1),
    taken: z.boolean(),
  }),
]);

export type NutritionAction = z.infer<typeof nutritionActionSchema>;

export const workoutSchema = z
  .object({
    exercise: z.enum(EXERCISES),
    reps: z.number().int().min(1).max(10000).optional(),
    sets: z.number().int().min(1).max(100).optional(),
    durationSec: z.number().int().min(1).max(86400).optional(),
    distanceKm: z.number().min(0.01).max(500).optional(),
  })
  .refine(
    (value) =>
      value.reps !== undefined ||
      value.durationSec !== undefined ||
      value.distanceKm !== undefined,
    { message: "Add reps, distance or duration" },
  );

export type WorkoutInput = z.infer<typeof workoutSchema>;

export const trackerActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("water"),
    amountMl: z.number().int().min(50).max(5000),
  }),
  z.object({
    type: z.literal("sleep"),
    hours: z.number().min(0).max(24),
    energy: z.number().int().min(1).max(5),
  }),
  z.object({
    type: z.literal("weight"),
    weightKg: z.number().min(20).max(400),
  }),
]);

export type TrackerAction = z.infer<typeof trackerActionSchema>;

// ---------------------------------------------------------------------------
// LLM output contracts
//
// These are the exact shapes the AI must return. The route validates the
// model's JSON against them before anything reaches the UI, so a hallucinated
// field or a wrong enum can never crash a component.
// ---------------------------------------------------------------------------

export const interactionResultSchema = z.object({
  riskLevel: z.enum(["SAFE", "CAUTION", "AVOID"]),
  summary: z.string().trim().min(1).max(600),
  interactions: z
    .array(
      z.object({
        trigger: z.string().trim().min(1).max(160),
        medicationOrAllergy: z.string().trim().min(1).max(160),
        severity: z.enum(["LOW", "MEDIUM", "HIGH"]),
        reason: z.string().trim().min(1).max(600),
        timingTip: z.string().trim().max(300).optional(),
      }),
    )
    .max(25),
});

export type InteractionResult = z.infer<typeof interactionResultSchema>;

export const barcodeAnalysisSchema = z.object({
  riskScore: z.number().min(0).max(100),
  verdict: z.enum(["GOOD", "OKAY", "POOR"]),
  alerts: z
    .array(
      z.object({
        type: z.enum(["ALLERGY", "MEDICATION", "SENSITIVITY"]),
        ingredient: z.string().trim().min(1).max(160),
        reason: z.string().trim().min(1).max(600),
      }),
    )
    .max(25),
  pros: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        reason: z.string().trim().min(1).max(400),
      }),
    )
    .max(12),
  cons: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        reason: z.string().trim().min(1).max(400),
      }),
    )
    .max(12),
});

export type BarcodeAnalysis = z.infer<typeof barcodeAnalysisSchema>;

// ---------------------------------------------------------------------------
// Barcode scanner API contract
//
// Client-safe DTOs. `src/lib/openfoodfacts.ts` (server-only) builds these from
// the OFF payload; the route returns them and the scanner UI renders them.
// ---------------------------------------------------------------------------

export const barcodeCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{8,14}$/, "Enter an 8–14 digit barcode");

export type MacroValues = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type BarcodeNutrition = {
  per100g: MacroValues;
  perServing: MacroValues | null;
  servingLabel: string | null;
};

export type BarcodeProduct = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  ingredientsText: string | null;
  allergens: string[];
  additives: string[];
  /** Curated nutrient subset used by the prompt and the nutrition table. */
  nutriments: Record<string, number | string>;
  nutriscore: string | null;
  nova: number | null;
  nutrition: BarcodeNutrition;
};

export type BarcodeResponse =
  | {
      status: "ok";
      cached: boolean;
      product: BarcodeProduct;
      analysis: BarcodeAnalysis;
      profileIncomplete: boolean;
      /** Which provider/model produced the analysis (metadata only). */
      source?: AiSource | null;
      /** True when the analysis came from rules because the AI was unavailable. */
      aiUnavailable?: boolean;
    }
  | { status: "not_found" }
  /** Open Food Facts (the data source) could not be reached. */
  | { status: "error" }
  | {
      status: "sleeping";
      reason: "rate_limit" | "quota" | "timeout" | "error";
      /** Present when the product loaded but the analysis did not. */
      product: BarcodeProduct | null;
    };

export const visionExtractionSchema = z.object({
  dishName: z.string().trim().min(1).max(200),
  ingredients: z
    .array(z.string().trim().min(1).max(120))
    .max(40),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
});

export type VisionExtraction = z.infer<typeof visionExtractionSchema>;

// ---------------------------------------------------------------------------
// Interaction checker API contract
// ---------------------------------------------------------------------------

/** Max characters of a photo data URL (~1.5 MB). Enforced client and server. */
export const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000;

/** Data URLs must be a base64 JPEG/PNG/WebP, e.g. `data:image/jpeg;base64,…`. */
const imageDataUrl = z
  .string()
  .max(MAX_IMAGE_DATA_URL_LENGTH, "That photo is too large — try a smaller one.")
  .regex(
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/,
    "Unsupported image format",
  );

export const interactionRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("text"),
    food: z
      .string()
      .trim()
      .min(1, "Type a food or dish to check")
      .max(300, "That food name is too long"),
  }),
  z.object({
    mode: z.literal("photo"),
    image: imageDataUrl,
  }),
]);

export type InteractionRequest = z.infer<typeof interactionRequestSchema>;

/** Union the route always returns — the UI renders `sleeping` as a friendly card. */
export type InteractionResponse =
  | {
      status: "ok";
      data: InteractionResult;
      cached: boolean;
      foodName: string;
      ingredients: string[];
      /** True when the user has no medications/allergies saved yet. */
      profileIncomplete: boolean;
      /** Which provider/model produced the analysis (metadata only). */
      source?: AiSource | null;
      /** True when the analysis came from rules because the AI was unavailable. */
      aiUnavailable?: boolean;
    }
  | {
      status: "sleeping";
      reason: "rate_limit" | "quota" | "timeout" | "error";
    };
