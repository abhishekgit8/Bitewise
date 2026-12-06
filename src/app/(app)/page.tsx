import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Droplets,
  Dumbbell,
  Pill,
  ScanBarcode,
  Scale,
} from "lucide-react";
import { auth } from "@/auth";
import { Ring } from "@/components/ui/Ring";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getDashboardSnapshot } from "@/lib/queries";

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
    parts.push(
      `${log.reps} reps${log.sets ? ` × ${log.sets}` : ""}`,
    );
  }
  if (log.distanceKm !== null) parts.push(`${log.distanceKm} km`);
  if (log.durationSec !== null) {
    parts.push(`${Math.round(log.durationSec / 60)} min`);
  }
  return parts.join(" · ") || "Logged";
}

const cardClass =
  "rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-md";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const snapshot = await getDashboardSnapshot(session.user.id);
  const firstName = session.user.name?.trim().split(/\s+/)[0];
  const supplementRatio =
    snapshot.supplements.total > 0
      ? snapshot.supplements.taken / snapshot.supplements.total
      : 0;

  return (
    <div className="mx-auto w-full max-w-5xl py-8">
      <header>
        <p className="text-sm font-medium text-brand-700">
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {firstName ? `Today, ${firstName}.` : "Your day, in one plate."}
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-zinc-600">
          A snapshot of today&apos;s nutrition, movement and recovery. Tap any
          card to log more.
        </p>
      </header>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/nutrition" className={`${cardClass} sm:col-span-2`}>
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold text-zinc-900">Today&apos;s macros</h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
              Nutrition <ArrowRight className="size-3" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Ring
              label="Calories"
              value={snapshot.totals.calories}
              goal={snapshot.goals.calorieGoal}
              unit="kcal"
              color="#f59e0b"
            />
            <Ring
              label="Protein"
              value={snapshot.totals.protein}
              goal={snapshot.goals.proteinGoal}
              unit="g"
              color="#059669"
            />
            <Ring
              label="Carbs"
              value={snapshot.totals.carbs}
              goal={snapshot.goals.carbsGoal}
              unit="g"
              color="#2563eb"
            />
            <Ring
              label="Fat"
              value={snapshot.totals.fat}
              goal={snapshot.goals.fatGoal}
              unit="g"
              color="#db2777"
            />
          </div>
        </Link>

        <Link href="/trackers" className={cardClass}>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Droplets className="size-4 text-sky-500" aria-hidden="true" />
            Hydration
          </h2>
          <div className="mt-4">
            <ProgressBar
              label="Water"
              value={snapshot.hydration.todayMl}
              goal={snapshot.hydration.goalMl}
              unit="ml"
              colorClassName="bg-sky-500"
            />
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            {snapshot.hydration.todayMl >= snapshot.hydration.goalMl
              ? "Goal reached — nice work."
              : `${Math.max(
                  snapshot.hydration.goalMl - snapshot.hydration.todayMl,
                  0,
                )} ml to go.`}
          </p>
        </Link>

        <Link href="/nutrition" className={cardClass}>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Pill className="size-4 text-brand-600" aria-hidden="true" />
            Supplements
          </h2>
          <p className="mt-4 text-3xl font-semibold text-zinc-900">
            {snapshot.supplements.taken}
            <span className="text-base font-normal text-zinc-500">
              {" "}
              / {snapshot.supplements.total}
            </span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${Math.round(supplementRatio * 100)}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            {snapshot.supplements.total === 0
              ? "Add the supplements you take."
              : "taken today"}
          </p>
        </Link>

        <Link href="/workouts" className={cardClass}>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Dumbbell className="size-4 text-violet-500" aria-hidden="true" />
            Last workout
          </h2>
          {snapshot.lastWorkout ? (
            <>
              <p className="mt-4 text-lg font-semibold capitalize text-zinc-900">
                {snapshot.lastWorkout.exercise}
              </p>
              <p className="text-xs text-zinc-500">
                {workoutSummary(snapshot.lastWorkout)} ·{" "}
                {formatWhen(snapshot.lastWorkout.createdAt)}
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-zinc-500">
              No workouts yet. Log your first set.
            </p>
          )}
        </Link>

        <Link href="/scanner" className={cardClass}>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <ScanBarcode className="size-4 text-amber-600" aria-hidden="true" />
            Latest scan
          </h2>
          {snapshot.latestScan ? (
            <>
              <p className="mt-4 truncate text-lg font-semibold text-zinc-900">
                {snapshot.latestScan.productName ?? snapshot.latestScan.barcode}
              </p>
              <p className="text-xs text-zinc-500">
                {snapshot.latestScan.riskScore !== null
                  ? `Risk score ${snapshot.latestScan.riskScore}/100`
                  : "Scanned"}{" "}
                · {formatWhen(snapshot.latestScan.createdAt)}
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-zinc-500">
              No scans yet. Check a grocery barcode.
            </p>
          )}
        </Link>

        <Link href="/trackers" className={cardClass}>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
            <Scale className="size-4 text-amber-600" aria-hidden="true" />
            Weight
          </h2>
          {snapshot.weight ? (
            <>
              <p className="mt-4 text-3xl font-semibold text-zinc-900">
                {snapshot.weight.weightKg}
                <span className="text-base font-normal text-zinc-500"> kg</span>
              </p>
              <p className="text-xs text-zinc-500">
                Last logged {formatWhen(snapshot.weight.createdAt)}
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-zinc-500">
              No weigh-in yet. Add one in Trackers.
            </p>
          )}
        </Link>
      </div>

      <p className="mt-8 text-xs leading-5 text-zinc-500">
        Informational guidance only, not medical advice. Always consult your
        doctor or pharmacist.
      </p>
    </div>
  );
}
