"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Trash2, Trophy } from "lucide-react";
import { deleteJson, friendlyError, postJson } from "@/lib/client";
import { EXERCISES, type Exercise, type WorkoutInput } from "@/lib/schemas";
import type { WorkoutSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function logDetail(log: WorkoutSnapshot["logs"][number]): string {
  const parts: string[] = [];
  if (log.reps !== null) {
    parts.push(
      `${log.reps} rep${log.reps === 1 ? "" : "s"}${log.sets ? ` × ${log.sets} sets` : ""}`,
    );
  }
  if (log.distanceKm !== null) parts.push(`${log.distanceKm} km`);
  if (log.durationSec !== null) {
    parts.push(`${Math.round(log.durationSec / 60)} min`);
  }
  return parts.join(" · ") || "Logged";
}

export function WorkoutsClient({ snapshot }: { snapshot: WorkoutSnapshot }) {
  const router = useRouter();
  const [exercise, setExercise] = useState<Exercise>("push-ups");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasVolume = snapshot.volume.some((point) => point.volume > 0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const numeric = (key: string): number => {
      const value = Number(data.get(key) ?? 0);
      return Number.isFinite(value) ? value : 0;
    };

    const body: WorkoutInput = { exercise };
    if (exercise === "running") {
      const distance = numeric("distanceKm");
      if (distance <= 0) {
        setError("Add the distance you ran.");
        return;
      }
      body.distanceKm = distance;
      const minutes = numeric("minutes");
      if (minutes > 0) body.durationSec = Math.round(minutes * 60);
    } else {
      const reps = Math.round(numeric("reps"));
      if (reps <= 0) {
        setError("Add how many reps you did.");
        return;
      }
      body.reps = reps;
      const sets = Math.round(numeric("sets"));
      if (sets > 0) body.sets = sets;
    }

    setBusy("log");
    setError(null);
    setNotice(null);
    try {
      await postJson("/api/workouts", body);
      setNotice("Workout logged.");
      form.reset();
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    setError(null);
    setNotice(null);
    try {
      await deleteJson(`/api/workouts?id=${encodeURIComponent(id)}`);
      setNotice("Workout removed.");
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800"
        >
          {notice}
        </p>
      ) : null}

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Log a set</h2>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-zinc-600">
            Exercise
            <select
              value={exercise}
              onChange={(event) =>
                setExercise(event.target.value as Exercise)
              }
              className={inputClass}
            >
              {EXERCISES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          {exercise === "running" ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-zinc-600">
                Distance (km)
                <input
                  name="distanceKm"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  className={inputClass}
                />
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Duration (min, optional)
                <input
                  name="minutes"
                  type="number"
                  min="0"
                  step="1"
                  className={inputClass}
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-zinc-600">
                Reps
                <input
                  name="reps"
                  type="number"
                  min="1"
                  step="1"
                  required
                  className={inputClass}
                />
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Sets (optional)
                <input
                  name="sets"
                  type="number"
                  min="1"
                  step="1"
                  className={inputClass}
                />
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={busy !== null}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === "log" ? "Logging…" : "Log workout"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-zinc-900">30-day volume</h2>
          <span className="text-xs text-zinc-500">
            Today: {snapshot.todayVolume}
          </span>
        </div>
        {hasVolume ? (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={snapshot.volume}
                accessibilityLayer
                margin={{ top: 4, right: 8, bottom: 0, left: -20 }}
              >
                <defs>
                  <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => value.slice(5)}
                  tick={{ fontSize: 10, fill: "#71717a" }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#71717a" }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  labelFormatter={(value) => `Date: ${String(value)}`}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Area
                  type="monotone"
                  dataKey="volume"
                  name="Volume"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#volumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-3 rounded-xl bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-500">
            Log a workout to start your 30-day trend.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Personal records</h2>
        {snapshot.records.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Your best sets will appear here after your first workout.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {snapshot.records.map((record) => (
              <li
                key={record.exercise}
                className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
              >
                <p className="flex items-center gap-1.5 text-sm font-medium capitalize text-zinc-900">
                  <Trophy className="size-4 text-amber-500" aria-hidden="true" />
                  {record.exercise}
                </p>
                <p className="mt-1 text-xs text-zinc-600">
                  {record.maxReps !== null
                    ? `Best: ${record.maxReps} reps`
                    : record.maxDistanceKm !== null
                      ? `Best: ${record.maxDistanceKm} km`
                      : record.maxDurationSec !== null
                        ? `Best: ${Math.round(record.maxDurationSec / 60)} min`
                        : "Logged"}
                  {" · "}
                  {record.sessions} session{record.sessions === 1 ? "" : "s"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Recent workouts</h2>
        {snapshot.logs.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            No workouts yet. Your first set is one tap away.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {snapshot.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium capitalize text-zinc-900">
                    {log.exercise}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {logDetail(log)} · {formatDate(log.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${log.exercise} workout`}
                  disabled={busy !== null}
                  onClick={() => remove(log.id)}
                  className="rounded-lg p-2 text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
