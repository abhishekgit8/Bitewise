export const USER_MODES = ["NORMAL", "MEDICATION", "SUPPLEMENT"] as const;

export type UserMode = (typeof USER_MODES)[number];

export const USER_MODE_META: Record<
  UserMode,
  { label: string; shortLabel: string; description: string; checkHint: string }
> = {
  NORMAL: {
    label: "Normal user",
    shortLabel: "Normal",
    description:
      "Track everyday meals, workouts, hydration and sleep without a medication routine.",
    checkHint:
      "Food checks stay general and focus on your allergies and sensitivities.",
  },
  MEDICATION: {
    label: "Medication-taking user",
    shortLabel: "Medication",
    description:
      "Prioritise food-drug interaction checks against the medications you take regularly.",
    checkHint:
      "Medication conflicts are highlighted first in every food and barcode check.",
  },
  SUPPLEMENT: {
    label: "Supplement-taking user",
    shortLabel: "Supplements",
    description:
      "Focus on your daily supplement checklist, streaks and supplement interactions.",
    checkHint:
      "Supplements and sensitivities are highlighted first in every food and barcode check.",
  },
};

export function isUserMode(value: unknown): value is UserMode {
  return (
    typeof value === "string" &&
    (USER_MODES as readonly string[]).includes(value)
  );
}

export function userModeLabel(mode: UserMode | null | undefined): string {
  return mode ? USER_MODE_META[mode].label : "No mode chosen";
}
