import {
  Droplets,
  Dumbbell,
  Pill,
  Scale,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { BentoCard } from "@/components/ui/BentoCard";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Ring } from "@/components/ui/Ring";
import type { DashboardSnapshot } from "@/lib/queries";
import { USER_MODE_META } from "@/lib/userMode";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function workoutSummary(log: {
  exercise: string;
  reps: number | null;
  sets: number | null;
  distanceKm: number | null;
  durationSec: number | null;
}): string {
  const parts: string[] = [];
  if (log.reps !== null) {
    parts.push(`${log.reps} reps${log.sets ? ` × ${log.sets}` : ""}`);
  }
  if (log.distanceKm !== null) parts.push(`${log.distanceKm} km`);
  if (log.durationSec !== null) {
    parts.push(`${Math.round(log.durationSec / 60)} min`);
  }
  return parts.join(" · ") || "Logged";
}

export function DashboardHome({
  snapshot,
  firstName,
}: {
  snapshot: DashboardSnapshot;
  firstName?: string;
}) {
  const supplementRatio =
    snapshot.supplements.total > 0
      ? snapshot.supplements.taken / snapshot.supplements.total
      : 0;
  const waterLeft = Math.max(
    snapshot.hydration.goalMl - snapshot.hydration.todayMl,
    0,
  );
  const modeMeta = snapshot.userMode
    ? USER_MODE_META[snapshot.userMode]
    : null;

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <header className="relative overflow-hidden rounded-card border border-line bg-surface/75 p-5 shadow-soft sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-[var(--brand-2)] opacity-15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 size-56 rounded-full bg-[var(--brand-3)] opacity-10 blur-3xl"
        />
        <p className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
          <Sparkles className="size-3.5 text-brand-600" aria-hidden="true" />
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
          {firstName ? (
            <>
              Hey {firstName}, here&apos;s <span className="brand-text">today</span>.
            </>
          ) : (
            <>
              Your day, <span className="brand-text">in one plate</span>.
            </>
          )}
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-ink-soft">
          A snapshot of nutrition, movement and recovery. Tap any card to log
          more.
        </p>
        {modeMeta ? (
          <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 dark:border-brand-800 dark:bg-brand-900/35 dark:text-brand-200">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {modeMeta.label} · {modeMeta.checkHint}
          </p>
        ) : null}
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <BentoCard
          href="/nutrition"
          accent="nutrition"
          icon={UtensilsCrossed}
          eyebrow="Today's macros"
          className="sm:col-span-2"
          cta="Nutrition"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Ring
              label="Calories"
              value={snapshot.totals.calories}
              goal={snapshot.goals.calorieGoal}
              unit="kcal"
              color="var(--nutrition)"
              celebrate
            />
            <Ring
              label="Protein"
              value={snapshot.totals.protein}
              goal={snapshot.goals.proteinGoal}
              unit="g"
              color="var(--safe)"
              celebrate
            />
            <Ring
              label="Carbs"
              value={snapshot.totals.carbs}
              goal={snapshot.goals.carbsGoal}
              unit="g"
              color="var(--trackers)"
              celebrate
            />
            <Ring
              label="Fat"
              value={snapshot.totals.fat}
              goal={snapshot.goals.fatGoal}
              unit="g"
              color="var(--workouts)"
              celebrate
            />
          </div>
        </BentoCard>

        <BentoCard
          href="/trackers"
          accent="trackers"
          icon={Droplets}
          eyebrow="Hydration"
          cta="Trackers"
        >
          <p className="font-display text-3xl font-extrabold text-ink">
            {snapshot.hydration.todayMl}
            <span className="text-sm font-semibold text-ink-muted"> ml</span>
          </p>
          <p className="mb-2 mt-0.5 text-xs text-ink-muted">
            {waterLeft === 0
              ? "Goal reached — nice work 💧"
              : `${waterLeft} ml to go`}
          </p>
          <ProgressBar
            label="Water"
            value={snapshot.hydration.todayMl}
            goal={snapshot.hydration.goalMl}
            unit="ml"
          />
        </BentoCard>

        <BentoCard
          href="/nutrition"
          accent="nutrition"
          icon={Pill}
          eyebrow="Supplements"
          cta="Check off"
        >
          <p className="font-display text-3xl font-extrabold text-ink">
            {snapshot.supplements.taken}
            <span className="text-sm font-semibold text-ink-muted">
              {" "}
              / {snapshot.supplements.total}
            </span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-[var(--nutrition)]"
              style={{ width: `${Math.round(supplementRatio * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {snapshot.supplements.total === 0
              ? "Add the supplements you take."
              : "taken today"}
          </p>
        </BentoCard>

        <BentoCard
          href="/workouts"
          accent="workouts"
          icon={Dumbbell}
          eyebrow="Last workout"
          cta="Log"
        >
          {snapshot.lastWorkout ? (
            <>
              <p className="font-display text-xl font-extrabold capitalize text-ink">
                {snapshot.lastWorkout.exercise}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {workoutSummary(snapshot.lastWorkout)} ·{" "}
                {formatWhen(snapshot.lastWorkout.createdAt)}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              No workouts yet — your first set is one tap away. 💪
            </p>
          )}
        </BentoCard>

        <BentoCard
          href="/scanner"
          accent="scanner"
          icon={ScanBarcode}
          eyebrow="Latest scan"
          cta="Scan"
        >
          {snapshot.latestScan ? (
            <>
              <p className="truncate font-display text-xl font-extrabold text-ink">
                {snapshot.latestScan.productName ??
                  snapshot.latestScan.barcode}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {snapshot.latestScan.riskScore !== null
                  ? `Score ${snapshot.latestScan.riskScore}/100`
                  : "Scanned"}{" "}
                · {formatWhen(snapshot.latestScan.createdAt)}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              No scans yet. Check a grocery barcode. 🛒
            </p>
          )}
        </BentoCard>

        <BentoCard
          href="/trackers"
          accent="trackers"
          icon={Scale}
          eyebrow="Weight"
          cta="Trackers"
          className="lg:col-span-3"
        >
          {snapshot.weight ? (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="font-display text-3xl font-extrabold text-ink">
                {snapshot.weight.weightKg}
                <span className="text-sm font-semibold text-ink-muted"> kg</span>
              </p>
              <p className="text-xs text-ink-muted">
                Last logged {formatWhen(snapshot.weight.createdAt)}
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              No weigh-in yet. Add one in Trackers.
            </p>
          )}
        </BentoCard>
      </div>

      <p className="mt-8 flex items-start gap-2 rounded-2xl border border-line bg-surface/60 px-4 py-3 text-xs leading-5 text-ink-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Informational guidance only, not medical advice. Always consult your
        doctor or pharmacist.
      </p>
    </div>
  );
}
