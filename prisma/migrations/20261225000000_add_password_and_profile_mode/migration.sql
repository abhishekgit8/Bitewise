-- Email/password auth, user mode selection and profile measurements.

ALTER TABLE "User"
  ADD COLUMN "passwordHash" TEXT;

CREATE TYPE "UserMode" AS ENUM ('NORMAL', 'MEDICATION', 'SUPPLEMENT');

ALTER TABLE "HealthProfile"
  ADD COLUMN "userMode" "UserMode",
  ADD COLUMN "heightCm" DOUBLE PRECISION,
  ADD COLUMN "weightKg" DOUBLE PRECISION;
