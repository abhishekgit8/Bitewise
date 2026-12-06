import "server-only";
import type { ChatMessage } from "@/lib/ai/openrouter";

/**
 * Prompt text for all three AI steps.
 *
 * Shared rules: JSON only, no certainty claims, prefer CAUTION when unsure,
 * never invent medications or ingredients, never give dosage instructions.
 */

const INTERACTION_SHAPE = `{
  "riskLevel": "SAFE" | "CAUTION" | "AVOID",
  "summary": string,
  "interactions": [
    {
      "trigger": string,
      "medicationOrAllergy": string,
      "severity": "LOW" | "MEDIUM" | "HIGH",
      "reason": string,
      "timingTip"?: string
    }
  ]
}`;

export const INTERACTION_SYSTEM_PROMPT = `You are VitalPlate's cautious food-safety assistant.
Compare the food against the user's medications, food allergies and sensitivities.

Rules:
- Return ONLY JSON matching the schema. No markdown, no code fences, no prose.
- Never claim certainty. This is informational guidance, not medical advice.
- If you are unsure, choose "CAUTION" — never "SAFE".
- Never invent medications, allergies or ingredients that the user did not list.
- Do not give dosage instructions or tell the user to stop/start a medication.
- Only report interactions you can justify from the food and the profile.
- If the profile is empty, still assess common food safety and say the profile is incomplete in the summary.
- Keep "summary" short, plain English, and calm.

Schema:
${INTERACTION_SHAPE}`;

export type InteractionPromptInput = {
  foodName: string;
  ingredients: string[];
  medications: string[];
  allergies: string[];
  sensitivities: string[];
};

export function buildInteractionMessages({
  foodName,
  ingredients,
  medications,
  allergies,
  sensitivities,
}: InteractionPromptInput): ChatMessage[] {
  const list = (values: string[]) =>
    values.length > 0 ? values.join(", ") : "none recorded";

  return [
    { role: "system", content: INTERACTION_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        `Food: ${foodName}`,
        `Likely ingredients: ${list(ingredients)}`,
        `Medications: ${list(medications)}`,
        `Food allergies: ${list(allergies)}`,
        `Other sensitivities: ${list(sensitivities)}`,
        "Assess this food for this person and return the JSON only.",
      ].join("\n"),
    },
  ];
}

const VISION_SYSTEM_PROMPT = `You identify food from a photo for a nutrition app.
Rules:
- Return ONLY JSON matching this shape: {"dishName": string, "ingredients": string[], "confidence": "LOW"|"MEDIUM"|"HIGH"}
- Use a short common dish name.
- List likely visible or standard ingredients only. Do not invent exotic ingredients.
- If the image is unclear, use a low confidence and a best-effort description.`;

export function buildVisionMessages(imageDataUrl: string): ChatMessage[] {
  return [
    { role: "system", content: VISION_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        {
          type: "text",
          text: "What dish is this, and what are its likely ingredients? Return JSON only.",
        },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ],
    },
  ];
}

const BARCODE_SHAPE = `{
  "riskScore": number,
  "verdict": "GOOD" | "OKAY" | "POOR",
  "alerts": [{ "type": "ALLERGY" | "MEDICATION" | "SENSITIVITY", "ingredient": string, "reason": string }],
  "pros": [{ "title": string, "reason": string }],
  "cons": [{ "title": string, "reason": string }]
}`;

export const BARCODE_SYSTEM_PROMPT = `You are VitalPlate's grocery product analyst.
Score a packaged product for ONE specific person.

Rules:
- Return ONLY JSON matching the schema. No markdown, no code fences, no prose.
- riskScore is 0–100 where HIGHER is BETTER/safer for this person.
- "GOOD" generally means >= 70, "OKAY" 40–69, "POOR" < 40.
- Alerts are the most important output. Put allergy and medication conflicts first.
- Never invent ingredients, allergens or additives that are not in the product data.
- If ingredients are missing, say so in "cons" and lower the score; do not guess.
- Never give dosage instructions or medical advice.
- Pros and cons must be specific to this product and this person, not generic.

Schema:
${BARCODE_SHAPE}`;

export type BarcodePromptInput = {
  barcode: string;
  productName: string;
  brand: string | null;
  ingredientsText: string | null;
  allergens: string[];
  additives: string[];
  nutriments: Record<string, number | string>;
  nutriscore: string | null;
  nova: number | null;
  medications: string[];
  allergies: string[];
  sensitivities: string[];
};

export function buildBarcodeMessages({
  barcode,
  productName,
  brand,
  ingredientsText,
  allergens,
  additives,
  nutriments,
  nutriscore,
  nova,
  medications,
  allergies,
  sensitivities,
}: BarcodePromptInput): ChatMessage[] {
  const list = (values: string[]) =>
    values.length > 0 ? values.join(", ") : "none listed";

  return [
    { role: "system", content: BARCODE_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        `Barcode: ${barcode}`,
        `Product: ${productName}${brand ? ` (${brand})` : ""}`,
        `Ingredients: ${ingredientsText ?? "not available"}`,
        `Allergens: ${list(allergens)}`,
        `Additives: ${list(additives)}`,
        `Nutrients per 100g: ${JSON.stringify(nutriments)}`,
        `Nutri-Score: ${nutriscore ?? "not available"}`,
        `NOVA group: ${nova ?? "not available"}`,
        `User medications: ${list(medications)}`,
        `User food allergies: ${list(allergies)}`,
        `User sensitivities: ${list(sensitivities)}`,
        "Score this product for this person and return the JSON only.",
      ].join("\n"),
    },
  ];
}
