import type {
  BarcodeAnalysis,
  BarcodeProduct,
  InteractionResult,
} from "@/lib/schemas";

/**
 * Deterministic safety rules.
 *
 * These checks run before any AI provider and do not depend on one. They are
 * intentionally conservative: an allergy match or a HIGH medication conflict
 * produces AVOID, and any other match is at least CAUTION. The AI is used to
 * explain and extend the result, never to overrule a rule finding.
 *
 * This is informational guidance, not medical advice. The interaction table is
 * a small curated set of well-established food–drug interactions, not a
 * complete clinical database.
 */

export type RuleAlertType = "ALLERGY" | "MEDICATION" | "SENSITIVITY";

export type RuleFinding = {
  type: RuleAlertType;
  trigger: string;
  medicationOrAllergy: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  reason: string;
  timingTip?: string;
};

export type RuleCheck = {
  findings: RuleFinding[];
  riskLevel: "SAFE" | "CAUTION" | "AVOID";
};

export type RuleProfile = {
  medications: readonly string[];
  allergies: readonly string[];
  sensitivities: readonly string[];
};

/** Normalise text for phrase matching: lowercase, punctuation → spaces. */
export function normalizeRuleText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function singularVariants(term: string): string[] {
  const variants = new Set<string>([term]);
  if (term.endsWith("ies") && term.length > 3) {
    variants.add(`${term.slice(0, -3)}y`);
  }
  if (term.endsWith("es") && term.length > 2) {
    variants.add(term.slice(0, -2));
  }
  if (term.endsWith("s") && term.length > 1) {
    variants.add(term.slice(0, -1));
  } else {
    variants.add(`${term}s`);
  }
  return Array.from(variants);
}

/** Whole-word/phrase match, so "nut" does not match "nutrition". */
export function phraseMatches(haystack: string, needle: string): boolean {
  const text = normalizeRuleText(haystack);
  const term = normalizeRuleText(needle);
  if (!text || !term) return false;

  return singularVariants(term).some((variant) => {
    if (!variant) return false;
    const pattern = new RegExp(
      `(?:^|\\s)${escapeRegExp(variant)}(?:$|\\s)`,
      "u",
    );
    return pattern.test(text);
  });
}

/**
 * Common allergen/intolerance synonyms. A user who types "dairy" should still
 * match "milk" on a label, and "nuts" should match "almond".
 */
const TERM_SYNONYMS: Record<string, readonly string[]> = {
  dairy: ["milk", "cheese", "yogurt", "yoghurt", "butter", "cream", "whey", "casein"],
  milk: ["dairy", "cheese", "yogurt", "yoghurt", "butter", "cream", "whey", "casein"],
  lactose: ["milk", "cheese", "yogurt", "yoghurt", "cream", "butter", "whey"],
  nuts: ["peanut", "almond", "cashew", "walnut", "pistachio", "hazelnut", "pecan"],
  peanut: ["groundnut", "arachis"],
  gluten: ["wheat", "barley", "rye", "malt", "semolina", "spelt"],
  wheat: ["gluten", "flour", "semolina", "spelt", "farro"],
  soy: ["soya", "tofu", "edamame", "tempeh", "miso"],
  soya: ["soy", "tofu", "edamame", "tempeh", "miso"],
  egg: ["eggs", "albumin", "mayonnaise"],
  shellfish: ["shrimp", "prawn", "crab", "lobster", "clam", "mussel", "oyster", "scallop"],
  fish: ["salmon", "tuna", "cod", "haddock", "anchovy", "sardine"],
  sesame: ["tahini", "sesame oil"],
  caffeine: ["coffee", "espresso", "tea", "cola", "energy drink"],
  histamine: ["aged cheese", "fermented", "wine", "cured meat", "sauerkraut"],
};

function expandedVariants(term: string): string[] {
  const normalized = normalizeRuleText(term);
  if (!normalized) return [];
  return [normalized, ...(TERM_SYNONYMS[normalized] ?? [])];
}

/** Return the original user term for a matched normalized term, if possible. */
function originalTerm(
  values: readonly string[],
  matched: string,
): string {
  return (
    values.find((value) => phraseMatches(value, matched)) ??
    values.find((value) => expandedVariants(value).includes(matched)) ??
    matched
  );
}

function matchAny(
  haystack: string,
  terms: readonly string[],
): string | undefined {
  for (const term of terms) {
    if (expandedVariants(term).some((variant) => phraseMatches(haystack, variant))) {
      return term;
    }
  }
  return undefined;
}

type KnownInteraction = {
  foods: readonly string[];
  medications: readonly string[];
  severity: "LOW" | "MEDIUM" | "HIGH";
  reason: string;
  timingTip?: string;
};

/**
 * Curated, well-established interactions only. Keep entries conservative and
 * avoid dosage instructions.
 */
const KNOWN_INTERACTIONS: readonly KnownInteraction[] = [
  {
    foods: ["grapefruit", "grapefruit juice", "pomelo"],
    medications: [
      "simvastatin",
      "lovastatin",
      "atorvastatin",
      "amlodipine",
      "nifedipine",
      "felodipine",
      "amiodarone",
      "tacrolimus",
      "cyclosporine",
    ],
    severity: "MEDIUM",
    reason:
      "Grapefruit can raise blood levels of some medicines by slowing their breakdown. This can increase side effects.",
    timingTip: "Avoid grapefruit and grapefruit juice while taking this medicine; spacing the dose does not reliably help.",
  },
  {
    foods: [
      "kale",
      "spinach",
      "collard greens",
      "mustard greens",
      "turnip greens",
      "broccoli",
      "brussels sprouts",
      "brussel sprouts",
      "cabbage",
      "liver",
    ],
    medications: ["warfarin", "acenocoumarol", "phenprocoumon"],
    severity: "MEDIUM",
    reason:
      "These foods are high in vitamin K, which can affect how warfarin-type blood thinners work.",
    timingTip: "Keep your intake of leafy greens steady rather than making sudden large changes.",
  },
  {
    foods: [
      "aged cheese",
      "blue cheese",
      "cheddar",
      "parmesan",
      "swiss cheese",
      "gouda",
      "cured meat",
      "salami",
      "pepperoni",
      "fermented soy",
      "miso",
      "tempeh",
      "sauerkraut",
      "soy sauce",
      "tap beer",
      "red wine",
    ],
    medications: [
      "phenelzine",
      "tranylcypromine",
      "isocarboxazid",
      "selegiline",
      "rasagiline",
      "linezolid",
      "moclobemide",
    ],
    severity: "HIGH",
    reason:
      "These foods are high in tyramine. MAOI-type medicines can make tyramine raise blood pressure sharply.",
    timingTip: "Ask your prescriber or pharmacist for the full tyramine-restricted list.",
  },
  {
    foods: [
      "milk",
      "yogurt",
      "yoghurt",
      "cheese",
      "calcium supplement",
      "calcium carbonate",
      "antacid",
    ],
    medications: [
      "tetracycline",
      "doxycycline",
      "minocycline",
      "ciprofloxacin",
      "levofloxacin",
      "moxifloxacin",
      "levothyroxine",
    ],
    severity: "MEDIUM",
    reason:
      "Calcium can bind some antibiotics and thyroid medicine in the gut, reducing how much is absorbed.",
    timingTip: "Separate by at least 2 hours (4 hours for levothyroxine) unless your pharmacist advises otherwise.",
  },
  {
    foods: [
      "iron supplement",
      "fortified cereal",
      "red meat",
      "liver",
      "spinach",
      "lentils",
    ],
    medications: [
      "levothyroxine",
      "tetracycline",
      "doxycycline",
      "ciprofloxacin",
      "levofloxacin",
    ],
    severity: "MEDIUM",
    reason:
      "Iron can reduce absorption of thyroid medicine and some antibiotics when taken close together.",
    timingTip: "Separate iron-rich foods or supplements from these medicines by at least 2–4 hours.",
  },
  {
    foods: [
      "banana",
      "orange",
      "potato",
      "tomato",
      "spinach",
      "avocado",
      "salt substitute",
      "coconut water",
    ],
    medications: [
      "lisinopril",
      "enalapril",
      "ramipril",
      "benazepril",
      "captopril",
      "losartan",
      "valsartan",
      "irbesartan",
      "candesartan",
      "spironolactone",
      "eplerenone",
      "amiloride",
      "triamterene",
    ],
    severity: "MEDIUM",
    reason:
      "These foods are potassium-rich. ACE inhibitors, ARBs and potassium-sparing diuretics can raise potassium further.",
    timingTip: "Do not use salt substitutes without checking with your doctor; they are often potassium-based.",
  },
  {
    foods: ["licorice", "black licorice"],
    medications: [
      "digoxin",
      "hydrochlorothiazide",
      "furosemide",
      "lisinopril",
      "losartan",
      "spironolactone",
    ],
    severity: "MEDIUM",
    reason:
      "Licorice can lower potassium and raise blood pressure, which may work against these medicines.",
    timingTip: "Avoid large or frequent amounts of black licorice.",
  },
  {
    foods: ["alcohol", "beer", "wine", "spirits", "cocktail"],
    medications: [
      "metformin",
      "paracetamol",
      "acetaminophen",
      "warfarin",
      "ibuprofen",
      "naproxen",
      "codeine",
      "morphine",
      "opioid",
      "lorazepam",
      "diazepam",
      "alprazolam",
    ],
    severity: "MEDIUM",
    reason:
      "Alcohol can increase the risk of side effects with several medicines, including sedation, liver strain, bleeding or low blood sugar.",
    timingTip: "Ask your pharmacist whether any alcohol is safe with this medicine.",
  },
  {
    foods: ["coffee", "espresso", "energy drink", "tea", "cola", "caffeine"],
    medications: [
      "amphetamine",
      "dextroamphetamine",
      "methylphenidate",
      "theophylline",
    ],
    severity: "MEDIUM",
    reason:
      "Caffeine can add to the stimulant effect of these medicines and increase heart rate or jitteriness.",
    timingTip: "Keep caffeine intake moderate and avoid stacking energy drinks.",
  },
  {
    foods: ["garlic", "ginger", "ginkgo", "vitamin e", "fish oil"],
    medications: [
      "warfarin",
      "apixaban",
      "rivaroxaban",
      "dabigatran",
      "clopidogrel",
      "aspirin",
    ],
    severity: "LOW",
    reason:
      "These foods or supplements may slightly increase bleeding risk when combined with blood thinners.",
    timingTip: "Tell your prescriber about supplements and watch for unusual bruising or bleeding.",
  },
];

function riskLevelFor(findings: readonly RuleFinding[]): RuleCheck["riskLevel"] {
  if (findings.some((finding) => finding.type === "ALLERGY")) return "AVOID";
  if (findings.some((finding) => finding.severity === "HIGH")) return "AVOID";
  if (findings.length > 0) return "CAUTION";
  return "SAFE";
}

function dedupeFindings(findings: readonly RuleFinding[]): RuleFinding[] {
  const seen = new Set<string>();
  const result: RuleFinding[] = [];
  for (const finding of findings) {
    const key = [
      finding.type,
      normalizeRuleText(finding.trigger),
      normalizeRuleText(finding.medicationOrAllergy),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(finding);
  }
  return result;
}

function runRules(
  foodText: string,
  profile: RuleProfile,
): RuleCheck {
  const findings: RuleFinding[] = [];
  const haystack = normalizeRuleText(foodText);

  for (const allergy of profile.allergies) {
    const matched = matchAny(haystack, [allergy]);
    if (matched) {
      findings.push({
        type: "ALLERGY",
        trigger: matched,
        medicationOrAllergy: allergy,
        severity: "HIGH",
        reason: `The food or its ingredients mention "${matched}", which is on your allergy list.`,
      });
    }
  }

  for (const sensitivity of profile.sensitivities) {
    const matched = matchAny(haystack, [sensitivity]);
    if (matched) {
      findings.push({
        type: "SENSITIVITY",
        trigger: matched,
        medicationOrAllergy: sensitivity,
        severity: "MEDIUM",
        reason: `The food or its ingredients mention "${matched}", which is on your sensitivity list.`,
      });
    }
  }

  const medicationText = normalizeRuleText(profile.medications.join(" "));

  for (const interaction of KNOWN_INTERACTIONS) {
    const foodMatch = matchAny(haystack, interaction.foods);
    if (!foodMatch) continue;

    const medicationMatch = matchAny(medicationText, interaction.medications);
    if (!medicationMatch) continue;

    findings.push({
      type: "MEDICATION",
      trigger: foodMatch,
      medicationOrAllergy: originalTerm(profile.medications, medicationMatch),
      severity: interaction.severity,
      reason: interaction.reason,
      timingTip: interaction.timingTip,
    });
  }

  const deduped = dedupeFindings(findings);
  return { findings: deduped, riskLevel: riskLevelFor(deduped) };
}

export function checkFoodRules(input: {
  foodName: string;
  ingredients?: readonly string[];
  profile: RuleProfile;
}): RuleCheck {
  const text = [input.foodName, ...(input.ingredients ?? [])].join(" ");
  return runRules(text, input.profile);
}

export function checkProductRules(input: {
  product: BarcodeProduct;
  profile: RuleProfile;
}): RuleFinding[] {
  const product = input.product;
  const text = [
    product.name,
    product.ingredientsText ?? "",
    product.allergens.join(" "),
    product.additives.join(" "),
  ].join(" ");

  return runRules(text, input.profile).findings;
}

const RISK_ORDER: Record<InteractionResult["riskLevel"], number> = {
  SAFE: 0,
  CAUTION: 1,
  AVOID: 2,
};

function higherRisk(
  a: InteractionResult["riskLevel"],
  b: InteractionResult["riskLevel"],
): InteractionResult["riskLevel"] {
  return RISK_ORDER[b] > RISK_ORDER[a] ? b : a;
}

function toInteraction(finding: RuleFinding): InteractionResult["interactions"][number] {
  return {
    trigger: finding.trigger,
    medicationOrAllergy: finding.medicationOrAllergy,
    severity: finding.severity,
    reason: finding.reason,
    ...(finding.timingTip ? { timingTip: finding.timingTip } : {}),
  };
}

function dedupeInteractions(
  interactions: InteractionResult["interactions"],
): InteractionResult["interactions"] {
  const seen = new Set<string>();
  const result: InteractionResult["interactions"] = [];
  for (const interaction of interactions) {
    const key = `${normalizeRuleText(interaction.trigger)}|${normalizeRuleText(
      interaction.medicationOrAllergy,
    )}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(interaction);
    if (result.length >= 25) break;
  }
  return result;
}

function clampText(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).trim()}…` : value;
}

/** Merge rule findings into an AI result without ever lowering the risk. */
export function mergeInteractionResult(
  ai: InteractionResult,
  check: RuleCheck,
): InteractionResult {
  const ruleInteractions = check.findings.map(toInteraction);
  const interactions = dedupeInteractions([...ruleInteractions, ...ai.interactions]);

  const riskLevel = higherRisk(ai.riskLevel, check.riskLevel);

  let summary = ai.summary;
  if (check.findings.length > 0) {
    const prefix =
      "A rule-based safety check also flagged a possible concern for this profile. ";
    summary = clampText(`${prefix}${summary}`, 600);
  }

  return {
    riskLevel,
    summary,
    interactions,
  };
}

/** Deterministic result used when rules say AVOID, or when the AI is asleep. */
export function rulesOnlyInteractionResult(
  check: RuleCheck,
  options: { aiUnavailable?: boolean } = {},
): InteractionResult {
  const count = check.findings.length;
  const parts = [
    count > 0
      ? `Automated safety checks flagged ${count} possible concern${
          count === 1 ? "" : "s"
        } for this food.`
      : "No rule-based conflicts were identified for this food.",
    options.aiUnavailable
      ? "The AI explanation is unavailable right now, so this is a rules-only result."
      : "This result comes from rule-based checks, without an AI explanation.",
    "This is informational guidance, not medical advice — consult your doctor or pharmacist.",
  ];

  return {
    riskLevel: check.riskLevel === "SAFE" ? "CAUTION" : check.riskLevel,
    summary: clampText(parts.join(" "), 600),
    interactions: dedupeInteractions(check.findings.map(toInteraction)),
  };
}

// --- barcode -----------------------------------------------------------------

function verdictForScore(score: number): BarcodeAnalysis["verdict"] {
  if (score >= 70) return "GOOD";
  if (score >= 40) return "OKAY";
  return "POOR";
}

function ruleScoreCap(findings: readonly RuleFinding[]): number {
  if (findings.some((finding) => finding.type === "ALLERGY")) return 20;
  if (
    findings.some(
      (finding) => finding.type === "MEDICATION" && finding.severity === "HIGH",
    )
  ) {
    return 30;
  }
  if (findings.some((finding) => finding.type === "MEDICATION")) return 45;
  if (findings.some((finding) => finding.type === "SENSITIVITY")) return 55;
  return 100;
}

function toAlert(finding: RuleFinding): BarcodeAnalysis["alerts"][number] {
  return {
    type: finding.type,
    ingredient: finding.trigger,
    reason: finding.reason,
  };
}

function dedupeAlerts(
  alerts: BarcodeAnalysis["alerts"],
): BarcodeAnalysis["alerts"] {
  const seen = new Set<string>();
  const result: BarcodeAnalysis["alerts"] = [];
  for (const alert of alerts) {
    const key = `${alert.type}|${normalizeRuleText(alert.ingredient)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(alert);
    if (result.length >= 25) break;
  }
  return result;
}

/** Rule alerts are always first and always cap the AI score. */
export function mergeBarcodeAnalysis(
  ai: BarcodeAnalysis,
  findings: readonly RuleFinding[],
): BarcodeAnalysis {
  const alerts = dedupeAlerts([
    ...findings.map(toAlert),
    ...ai.alerts,
  ]);

  const capped = Math.min(ai.riskScore, ruleScoreCap(findings));
  const riskScore = Math.max(0, Math.min(100, capped));

  return {
    riskScore,
    verdict: verdictForScore(riskScore),
    alerts,
    pros: ai.pros,
    cons: ai.cons,
  };
}

/** Deterministic barcode analysis used when the AI is unavailable. */
export function rulesOnlyBarcodeAnalysis(
  findings: readonly RuleFinding[],
): BarcodeAnalysis {
  const riskScore = Math.max(0, Math.min(100, ruleScoreCap(findings)));

  return {
    riskScore,
    verdict: verdictForScore(riskScore),
    alerts: dedupeAlerts(findings.map(toAlert)),
    pros: [],
    cons: [
      {
        title: "AI explanation unavailable",
        reason:
          "The personalised AI analysis could not run. This result comes from rule-based allergy and interaction checks only.",
      },
    ],
  };
}
