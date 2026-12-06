-- Nutrition + hydration goals on the safety profile.
-- Safe to add here: HealthProfile rows keep the defaults for existing users.

ALTER TABLE "HealthProfile"
  ADD COLUMN "calorieGoal"     INTEGER NOT NULL DEFAULT 2000,
  ADD COLUMN "proteinGoal"     INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN "carbsGoal"       INTEGER NOT NULL DEFAULT 250,
  ADD COLUMN "fatGoal"         INTEGER NOT NULL DEFAULT 70,
  ADD COLUMN "hydrationGoalMl" INTEGER NOT NULL DEFAULT 2500;
