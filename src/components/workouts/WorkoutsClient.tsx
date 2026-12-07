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
import { Activity, Dumbbell, Flame, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { deleteJson, friendlyError, postJson } from "@/lib/client";
import { EXERCISES, type Exercise, type WorkoutInput } from "@/lib/schemas";
import type { WorkoutSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";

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
  const toast = useToast();
  const [exercise, setExercise] = useState<Exercise>("push-ups");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    try {
      await postJson("/api/workouts", body);
      toast.show("Workout logged. Nice work!");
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
    try {
      await deleteJson(`/api/workouts?id=${encodeURIComponent(id)}`);
      toast.show("Workout removed.");
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5" data-accent="workouts">
      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      <Card accent="workouts" hero>
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Dumbbell
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
        >
          Log a set
        </CardTitle>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <fieldset>
            <legend className="text-xs font-semibold text-ink-soft">
              Exercise
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXERCISES.map((item) => {
                const active = item === exercise;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setExercise(item)}
                    className={`min-h-11 rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition active:scale-95 ${
                      active
                        ? "border-transparent bg-[var(--accent-strong)] text-white shadow-soft"
                        : "border-line bg-surface text-ink-soft hover:bg-surface-muted"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {exercise === "running" ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-ink-soft">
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
              <label className="text-xs font-semibold text-ink-soft">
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
              <label className="text-xs font-semibold text-ink-soft">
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
              <label className="text-xs font-semibold text-ink-soft">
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

          <Button type="submit" variant="accent" disabled={busy !== null}>
            {busy === "log" ? "Logging…" : "Log workout"}
          </Button>
        </form>
      </Card>

      <Card accent="workouts">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Activity
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
          action={
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-ink)]">
              Today: {snapshot.todayVolume}
            </span>
          }
        >
          30-day volume
        </CardTitle>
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
                    <stop
                      offset="0%"
                      stopColor="var(--accent)"
                      stopOpacity={0.45}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--accent)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => value.slice(5)}
                  tick={{ fontSize: 10, fill: "var(--ink-muted)" }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "var(--ink-muted)" }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  labelFormatter={(value) => `Date: ${String(value)}`}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    color: "var(--ink)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="volume"
                  name="Volume"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  fill="url(#volumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            emoji="📈"
            title="No trend yet"
            description="Log a workout to start your 30-day volume trend."
            className="mt-3"
          />
        )}
      </Card>

      <Card accent="workouts">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Trophy
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
        >
          Personal records
        </CardTitle>
        {snapshot.records.length === 0 ? (
          <EmptyState
            emoji="🏆"
            title="No records yet"
            description="Your best sets appear here after your first workout."
            className="mt-3"
          />
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {snapshot.records.map((record) => (
              <li
                key={record.exercise}
                className="rounded-2xl border border-line bg-surface-soft p-3"
              >
                <p className="flex items-center gap-1.5 text-sm font-semibold capitalize text-ink">
                  <Flame
                    className="size-4 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  {record.exercise}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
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
      </Card>

      <Card accent="workouts">
        <CardTitle
          action={
            <span className="text-xs font-semibold text-ink-muted">
              Last {Math.min(snapshot.logs.length, 12)}
            </span>
          }
        >
          Recent workouts
        </CardTitle>
        {snapshot.logs.length === 0 ? (
          <EmptyState
            emoji="💪"
            title="No workouts yet"
            description="Your first set is one tap away — start with a quick win."
            className="mt-3"
          />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {snapshot.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold capitalize text-ink">
                    {log.exercise}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {logDetail(log)} · {formatDate(log.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${log.exercise} workout`}
                  disabled={busy !== null}
                  onClick={() => remove(log.id)}
                  className="grid size-11 place-items-center rounded-xl text-ink-muted transition hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
