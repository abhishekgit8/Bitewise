"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets, Moon, Plus, Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { EnergyRating } from "@/components/ui/EnergyRating";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useToast } from "@/components/ui/Toast";
import { WaterGlass } from "@/components/ui/WaterGlass";
import { friendlyError, postJson } from "@/lib/client";
import type { TrackerAction } from "@/lib/schemas";
import type { TrackerSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";

function formatDay(value: string): string {
  return value.slice(5);
}

export function TrackersClient({ snapshot }: { snapshot: TrackerSnapshot }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sleepKey, setSleepKey] = useState(0);

  async function send(action: TrackerAction, message: string) {
    setBusy(action.type);
    setError(null);
    try {
      await postJson("/api/trackers", action);
      toast.show(message);
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  async function onSleepSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const hours = Number(data.get("hours") ?? 0);
    const energy = Number(data.get("energy") ?? 3);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      setError("Enter hours slept between 0 and 24.");
      return;
    }
    await send(
      { type: "sleep", hours, energy: Math.round(energy) },
      "Sleep logged.",
    );
    form.reset();
    setSleepKey((current) => current + 1);
  }

  async function onWeightSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const weightKg = Number(new FormData(form).get("weightKg") ?? 0);
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) {
      setError("Enter a weight between 20 and 400 kg.");
      return;
    }
    await send({ type: "weight", weightKg }, "Weight logged.");
    form.reset();
  }

  const { hydration, sleep, weight } = snapshot;
  const maxWater = Math.max(
    hydration.goalMl,
    ...hydration.series.map((point) => point.ml),
    1,
  );
  const waterLeft = Math.max(hydration.goalMl - hydration.todayMl, 0);

  return (
    <div className="space-y-5" data-accent="trackers">
      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      <Card accent="trackers" hero>
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Droplets
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
          action={
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-ink)]">
              {waterLeft === 0 ? "Goal reached 💧" : `${waterLeft} ml to go`}
            </span>
          }
        >
          Hydration
        </CardTitle>

        <div className="mt-4 flex items-center gap-5">
          <WaterGlass value={hydration.todayMl} goal={hydration.goalMl} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-3xl font-extrabold text-ink">
              {hydration.todayMl}
              <span className="text-sm font-semibold text-ink-muted"> ml</span>
            </p>
            <p className="mb-2 text-xs text-ink-muted">
              of {hydration.goalMl} ml today
            </p>
            <ProgressBar
              label="Water"
              value={hydration.todayMl}
              goal={hydration.goalMl}
              unit="ml"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="accent"
            disabled={busy !== null}
            onClick={() =>
              send(
                { type: "water", amountMl: 250 },
                "+250 ml of water logged.",
              )
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            250 ml
          </Button>
          <Button
            variant="secondary"
            disabled={busy !== null}
            onClick={() =>
              send(
                { type: "water", amountMl: 500 },
                "+500 ml of water logged.",
              )
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            500 ml
          </Button>
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-surface-soft p-4">
          <p className="text-xs font-semibold text-ink-muted">Last 7 days</p>
          <div className="mt-3 flex h-24 items-end gap-2">
            {hydration.series.map((point) => (
              <div
                key={point.date}
                className="flex h-full flex-1 flex-col items-center gap-1"
              >
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-md bg-[var(--accent)] opacity-80 transition-[height] duration-500"
                    style={{
                      height: `${Math.max((point.ml / maxWater) * 100, 4)}%`,
                    }}
                    title={`${point.ml} ml on ${point.date}`}
                  />
                </div>
                <span className="text-[10px] text-ink-muted">
                  {formatDay(point.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card accent="trackers">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Moon
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
        >
          Sleep &amp; energy
        </CardTitle>
        <p className="mt-2 text-sm text-ink-soft">
          {sleep.latest
            ? `Last logged: ${sleep.latest.hours}h, feeling ${sleep.latest.energy}/5.`
            : "No sleep logged yet — add last night to see your rhythm."}
        </p>
        <form onSubmit={onSleepSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 items-end gap-3">
            <label className="text-xs font-semibold text-ink-soft">
              Hours slept
              <input
                name="hours"
                type="number"
                min="0"
                max="24"
                step="0.25"
                required
                className={inputClass}
              />
            </label>
            <EnergyRating key={sleepKey} />
          </div>
          <Button type="submit" variant="accent" disabled={busy !== null}>
            {busy === "sleep" ? "Saving…" : "Log sleep"}
          </Button>
        </form>
      </Card>

      <Card accent="trackers">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Scale
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
          action={
            weight.latest ? (
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-ink)]">
                {weight.latest.weightKg} kg
              </span>
            ) : undefined
          }
        >
          Weight
        </CardTitle>
        <p className="mt-2 text-sm text-ink-soft">
          {weight.latest
            ? `Latest: ${weight.latest.weightKg} kg on ${new Date(
                weight.latest.createdAt,
              ).toLocaleDateString()}.`
            : "No weight logged yet."}
        </p>
        <form onSubmit={onWeightSubmit} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-32 flex-1 text-xs font-semibold text-ink-soft">
            Weight (kg)
            <input
              name="weightKg"
              type="number"
              min="20"
              max="400"
              step="0.1"
              required
              className={inputClass}
            />
          </label>
          <Button type="submit" variant="accent" disabled={busy !== null}>
            {busy === "weight" ? "Saving…" : "Log weight"}
          </Button>
        </form>

        {weight.series.length > 1 ? (
          <div className="mt-5 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={weight.series}
                accessibilityLayer
                margin={{ top: 4, right: 8, bottom: 0, left: -20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDay}
                  tick={{ fontSize: 10, fill: "var(--ink-muted)" }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis
                  domain={["dataMin - 2", "dataMax + 2"]}
                  tick={{ fontSize: 10, fill: "var(--ink-muted)" }}
                  tickLine={false}
                  axisLine={false}
                  width={40}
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
                <Line
                  type="monotone"
                  dataKey="kg"
                  name="Weight (kg)"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            emoji="⚖️"
            title="No trend line yet"
            description="Log at least two weigh-ins to see your trend."
            className="mt-4"
          />
        )}
      </Card>
    </div>
  );
}
