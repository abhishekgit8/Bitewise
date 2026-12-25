import "server-only";
import { prisma } from "@/lib/prisma";
import { computeProfileHash } from "@/lib/profileHash";
import { DEFAULT_GOALS, type Goals } from "@/lib/schemas";
import { addUtcDays, dateKey, lastDayKeys, startOfUtcDay } from "@/lib/dates";
import type { UserMode } from "@/lib/userMode";

/** Hash of an empty safety profile; used when a profile row is first created. */
export const EMPTY_PROFILE_HASH = computeProfileHash({
  medications: [],
  allergies: [],
  sensitivities: [],
});

/**
 * Create the profile on first access so goals and the safety-profile editor
 * always have a row to read/update. Every query is keyed by `userId`.
 */
export async function ensureProfile(userId: string) {
  return prisma.healthProfile.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      profileHash: EMPTY_PROFILE_HASH,
      ...DEFAULT_GOALS,
    },
  });
}

export type ProfileSnapshot = {
  medications: string[];
  allergies: string[];
  sensitivities: string[];
  profileHash: string;
  userMode: UserMode | null;
  heightCm: number | null;
  weightKg: number | null;
  goals: Goals;
};

export type UserDetails = {
  name: string | null;
  email: string | null;
};

export async function getProfile(userId: string): Promise<ProfileSnapshot> {
  const profile = await ensureProfile(userId);
  return {
    medications: profile.medications,
    allergies: profile.allergies,
    sensitivities: profile.sensitivities,
    profileHash: profile.profileHash,
    userMode: profile.userMode,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    goals: {
      calorieGoal: profile.calorieGoal,
      proteinGoal: profile.proteinGoal,
      carbsGoal: profile.carbsGoal,
      fatGoal: profile.fatGoal,
      hydrationGoalMl: profile.hydrationGoalMl,
    },
  };
}

/** Just the selected mode, used by the app shell to decide whether to prompt. */
export async function getUserMode(userId: string): Promise<UserMode | null> {
  const profile = await ensureProfile(userId);
  return profile.userMode;
}

export async function getUserDetails(userId: string): Promise<UserDetails> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });
  return { name: user?.name ?? null, email: user?.email ?? null };
}

// ---------------------------------------------------------------------------
// Nutrition
// ---------------------------------------------------------------------------

export type MacroTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type FoodLogDto = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: string;
  createdAt: string;
};

export type MealTemplateDto = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type SupplementDto = {
  id: string;
  name: string;
  takenToday: boolean;
  streak: number;
};

export type NutritionSnapshot = {
  date: string;
  totals: MacroTotals;
  goals: Goals;
  logs: FoodLogDto[];
  templates: MealTemplateDto[];
  supplements: SupplementDto[];
};

function sumMacros(logs: FoodLogDto[]): MacroTotals {
  return logs.reduce<MacroTotals>(
    (totals, log) => ({
      calories: totals.calories + log.calories,
      protein: totals.protein + log.protein,
      carbs: totals.carbs + log.carbs,
      fat: totals.fat + log.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

function computeStreak(days: Set<string>, today: string): number {
  const todayDate = startOfUtcDay();
  let cursor = days.has(today) ? todayDate : addUtcDays(todayDate, -1);
  let streak = 0;
  while (days.has(dateKey(cursor))) {
    streak += 1;
    cursor = addUtcDays(cursor, -1);
  }
  return streak;
}

export async function getNutritionSnapshot(
  userId: string,
): Promise<NutritionSnapshot> {
  const dayStart = startOfUtcDay();
  const dayEnd = addUtcDays(dayStart, 1);
  const todayKey = dateKey(dayStart);

  const profile = await ensureProfile(userId);

  const [logs, templates, supplements, takenHistory, todayLogs] =
    await Promise.all([
      prisma.foodLog.findMany({
        where: { userId, createdAt: { gte: dayStart, lt: dayEnd } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.mealTemplate.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.supplement.findMany({
        where: { userId },
        orderBy: { createdAt: "asc" },
      }),
      prisma.supplementLog.findMany({
        where: {
          userId,
          taken: true,
          date: { gte: addUtcDays(dayStart, -180) },
        },
        select: { supplementId: true, date: true },
      }),
      prisma.supplementLog.findMany({
        where: { userId, date: dayStart },
        select: { supplementId: true, taken: true },
      }),
    ]);

  const streakDays = new Map<string, Set<string>>();
  for (const entry of takenHistory) {
    const key = entry.supplementId;
    const days = streakDays.get(key) ?? new Set<string>();
    days.add(dateKey(entry.date));
    streakDays.set(key, days);
  }

  const takenToday = new Set(
    todayLogs.filter((log) => log.taken).map((log) => log.supplementId),
  );

  const logDtos: FoodLogDto[] = logs.map((log) => ({
    id: log.id,
    name: log.name,
    calories: log.calories,
    protein: log.protein,
    carbs: log.carbs,
    fat: log.fat,
    source: log.source,
    createdAt: log.createdAt.toISOString(),
  }));

  return {
    date: todayKey,
    totals: sumMacros(logDtos),
    goals: {
      calorieGoal: profile.calorieGoal,
      proteinGoal: profile.proteinGoal,
      carbsGoal: profile.carbsGoal,
      fatGoal: profile.fatGoal,
      hydrationGoalMl: profile.hydrationGoalMl,
    },
    logs: logDtos,
    templates: templates.map((template) => ({
      id: template.id,
      name: template.name,
      calories: template.calories,
      protein: template.protein,
      carbs: template.carbs,
      fat: template.fat,
    })),
    supplements: supplements.map((supplement) => ({
      id: supplement.id,
      name: supplement.name,
      takenToday: takenToday.has(supplement.id),
      streak: computeStreak(
        streakDays.get(supplement.id) ?? new Set<string>(),
        todayKey,
      ),
    })),
  };
}

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------

export type WorkoutLogDto = {
  id: string;
  exercise: string;
  reps: number | null;
  sets: number | null;
  durationSec: number | null;
  distanceKm: number | null;
  createdAt: string;
};

export type WorkoutRecord = {
  exercise: string;
  maxReps: number | null;
  maxDistanceKm: number | null;
  maxDurationSec: number | null;
  sessions: number;
};

export type VolumePoint = { date: string; volume: number };

export type WorkoutSnapshot = {
  logs: WorkoutLogDto[];
  records: WorkoutRecord[];
  volume: VolumePoint[];
  todayVolume: number;
};

/** One number per session so the 30-day trend combines all exercises. */
export function workoutVolume(log: {
  reps: number | null;
  sets: number | null;
  distanceKm: number | null;
  durationSec: number | null;
}): number {
  if (log.reps !== null) return log.reps * (log.sets ?? 1);
  if (log.distanceKm !== null) return log.distanceKm * 10;
  if (log.durationSec !== null) return log.durationSec / 60;
  return 0;
}

export async function getWorkoutSnapshot(
  userId: string,
): Promise<WorkoutSnapshot> {
  const dayStart = startOfUtcDay();
  const volumeStart = addUtcDays(dayStart, -29);

  const [logs, grouped, recent] = await Promise.all([
    prisma.workoutLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.workoutLog.groupBy({
      by: ["exercise"],
      where: { userId },
      _max: { reps: true, distanceKm: true, durationSec: true },
      _count: { _all: true },
    }),
    prisma.workoutLog.findMany({
      where: { userId, createdAt: { gte: volumeStart } },
      select: {
        createdAt: true,
        reps: true,
        sets: true,
        distanceKm: true,
        durationSec: true,
      },
    }),
  ]);

  const bucket = new Map<string, number>();
  for (const log of recent) {
    const key = dateKey(log.createdAt);
    bucket.set(key, (bucket.get(key) ?? 0) + workoutVolume(log));
  }

  const volume = lastDayKeys(30).map((date) => ({
    date,
    volume: Math.round((bucket.get(date) ?? 0) * 10) / 10,
  }));

  return {
    logs: logs.map((log) => ({
      id: log.id,
      exercise: log.exercise,
      reps: log.reps,
      sets: log.sets,
      durationSec: log.durationSec,
      distanceKm: log.distanceKm,
      createdAt: log.createdAt.toISOString(),
    })),
    records: grouped.map((row) => ({
      exercise: row.exercise,
      maxReps: row._max.reps,
      maxDistanceKm: row._max.distanceKm,
      maxDurationSec: row._max.durationSec,
      sessions: row._count._all,
    })),
    volume,
    todayVolume: volume[volume.length - 1]?.volume ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Trackers
// ---------------------------------------------------------------------------

export type HydrationSnapshot = {
  todayMl: number;
  goalMl: number;
  series: Array<{ date: string; ml: number }>;
};

export type SleepEntry = {
  hours: number;
  energy: number;
  createdAt: string;
};

export type SleepSnapshot = {
  latest: SleepEntry | null;
  series: Array<{ date: string; hours: number; energy: number }>;
};

export type WeightSnapshot = {
  latest: { weightKg: number; createdAt: string } | null;
  series: Array<{ date: string; kg: number }>;
};

export type TrackerSnapshot = {
  hydration: HydrationSnapshot;
  sleep: SleepSnapshot;
  weight: WeightSnapshot;
};

export async function getTrackerSnapshot(
  userId: string,
): Promise<TrackerSnapshot> {
  const dayStart = startOfUtcDay();
  const weekStart = addUtcDays(dayStart, -6);
  const weightStart = addUtcDays(dayStart, -29);
  const sleepStart = addUtcDays(dayStart, -13);

  const profile = await ensureProfile(userId);

  const [waterToday, waterRecent, sleepLogs, weightLogs] = await Promise.all([
    prisma.hydrationLog.aggregate({
      where: { userId, createdAt: { gte: dayStart } },
      _sum: { amountMl: true },
    }),
    prisma.hydrationLog.findMany({
      where: { userId, createdAt: { gte: weekStart } },
      select: { amountMl: true, createdAt: true },
    }),
    prisma.sleepLog.findMany({
      where: { userId, createdAt: { gte: sleepStart } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.weightLog.findMany({
      where: { userId, createdAt: { gte: weightStart } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const waterBucket = new Map<string, number>();
  for (const log of waterRecent) {
    const key = dateKey(log.createdAt);
    waterBucket.set(key, (waterBucket.get(key) ?? 0) + log.amountMl);
  }

  const sleepByDay = new Map<
    string,
    { hours: number; energy: number; createdAt: string }
  >();
  for (const log of sleepLogs) {
    const key = dateKey(log.createdAt);
    if (!sleepByDay.has(key)) {
      sleepByDay.set(key, {
        hours: log.hours,
        energy: log.energy,
        createdAt: log.createdAt.toISOString(),
      });
    }
  }

  const weightByDay = new Map<string, number>();
  for (const log of weightLogs) {
    weightByDay.set(dateKey(log.createdAt), log.weightKg);
  }

  const latestSleep = sleepLogs[0] ?? null;
  const latestWeight = weightLogs[weightLogs.length - 1] ?? null;

  return {
    hydration: {
      todayMl: waterToday._sum.amountMl ?? 0,
      goalMl: profile.hydrationGoalMl,
      series: lastDayKeys(7).map((date) => ({
        date,
        ml: waterBucket.get(date) ?? 0,
      })),
    },
    sleep: {
      latest: latestSleep
        ? {
            hours: latestSleep.hours,
            energy: latestSleep.energy,
            createdAt: latestSleep.createdAt.toISOString(),
          }
        : null,
      series: lastDayKeys(14)
        .filter((date) => sleepByDay.has(date))
        .map((date) => {
          const entry = sleepByDay.get(date)!;
          return { date, hours: entry.hours, energy: entry.energy };
        }),
    },
    weight: {
      latest: latestWeight
        ? {
            weightKg: latestWeight.weightKg,
            createdAt: latestWeight.createdAt.toISOString(),
          }
        : null,
      series: lastDayKeys(30)
        .filter((date) => weightByDay.has(date))
        .map((date) => ({ date, kg: weightByDay.get(date)! })),
    },
  };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type DashboardSnapshot = {
  totals: MacroTotals;
  goals: Goals;
  userMode: UserMode | null;
  hydration: { todayMl: number; goalMl: number };
  supplements: { taken: number; total: number };
  lastWorkout: WorkoutLogDto | null;
  latestScan: {
    barcode: string;
    productName: string | null;
    riskScore: number | null;
    verdict: string | null;
    createdAt: string;
  } | null;
  weight: { weightKg: number; createdAt: string } | null;
};

export async function getDashboardSnapshot(
  userId: string,
): Promise<DashboardSnapshot> {
  const dayStart = startOfUtcDay();
  const dayEnd = addUtcDays(dayStart, 1);

  const profile = await ensureProfile(userId);

  const [foodLogs, waterToday, supplementCount, takenToday, lastWorkout, latestScan, latestWeight] =
    await Promise.all([
      prisma.foodLog.findMany({
        where: { userId, createdAt: { gte: dayStart, lt: dayEnd } },
        select: { calories: true, protein: true, carbs: true, fat: true },
      }),
      prisma.hydrationLog.aggregate({
        where: { userId, createdAt: { gte: dayStart } },
        _sum: { amountMl: true },
      }),
      prisma.supplement.count({ where: { userId } }),
      prisma.supplementLog.count({
        where: { userId, date: dayStart, taken: true },
      }),
      prisma.workoutLog.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.scanHistory.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.weightLog.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const totals = foodLogs.reduce<MacroTotals>(
    (sum, log) => ({
      calories: sum.calories + log.calories,
      protein: sum.protein + log.protein,
      carbs: sum.carbs + log.carbs,
      fat: sum.fat + log.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return {
    totals,
    goals: {
      calorieGoal: profile.calorieGoal,
      proteinGoal: profile.proteinGoal,
      carbsGoal: profile.carbsGoal,
      fatGoal: profile.fatGoal,
      hydrationGoalMl: profile.hydrationGoalMl,
    },
    userMode: profile.userMode,
    hydration: {
      todayMl: waterToday._sum.amountMl ?? 0,
      goalMl: profile.hydrationGoalMl,
    },
    supplements: { taken: takenToday, total: supplementCount },
    lastWorkout: lastWorkout
      ? {
          id: lastWorkout.id,
          exercise: lastWorkout.exercise,
          reps: lastWorkout.reps,
          sets: lastWorkout.sets,
          durationSec: lastWorkout.durationSec,
          distanceKm: lastWorkout.distanceKm,
          createdAt: lastWorkout.createdAt.toISOString(),
        }
      : null,
    latestScan: latestScan
      ? {
          barcode: latestScan.barcode,
          productName: latestScan.productName,
          riskScore: latestScan.riskScore,
          verdict: latestScan.verdict,
          createdAt: latestScan.createdAt.toISOString(),
        }
      : null,
    weight: latestWeight
      ? {
          weightKg: latestWeight.weightKg,
          createdAt: latestWeight.createdAt.toISOString(),
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Interaction history
// ---------------------------------------------------------------------------

export type InteractionHistoryDto = {
  id: string;
  foodQuery: string;
  riskLevel: string;
  createdAt: string;
};

/** Most recent food checks for the user (newest first). */
export async function getRecentInteractions(
  userId: string,
  take = 5,
): Promise<InteractionHistoryDto[]> {
  const rows = await prisma.interactionHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((row) => ({
    id: row.id,
    foodQuery: row.foodQuery,
    riskLevel: row.riskLevel,
    createdAt: row.createdAt.toISOString(),
  }));
}

// ---------------------------------------------------------------------------
// Scan history
// ---------------------------------------------------------------------------

export type ScanHistoryDto = {
  id: string;
  barcode: string;
  productName: string | null;
  riskScore: number | null;
  verdict: string | null;
  createdAt: string;
};

/** Most recent barcode scans for the user (newest first). */
export async function getRecentScans(
  userId: string,
  take = 5,
): Promise<ScanHistoryDto[]> {
  const rows = await prisma.scanHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((row) => ({
    id: row.id,
    barcode: row.barcode,
    productName: row.productName,
    riskScore: row.riskScore,
    verdict: row.verdict,
    createdAt: row.createdAt.toISOString(),
  }));
}
