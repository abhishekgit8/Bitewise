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
import { Droplets, Moon, Scale } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { friendlyError, postJson } from "@/lib/client";
import type { TrackerAction } from "@/lib/schemas";
import type { TrackerSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";

function formatDay(value: string): string {
  return value.slice(5);
}

export function TrackersClient({ snapshot }: { snapshot: TrackerSnapshot }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function send(action: TrackerAction, message: string) {
    setBusy(action.type);
    setError(null);
    setNotice(null);
    try {
      await postJson("/api/trackers", action);
      setNotice(message);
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
        <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
          <Droplets className="size-4 text-sky-500" aria-hidden="true" />
          Hydration
        </h2>
        <div className="mt-3">
          <ProgressBar
            label="Today"
            value={hydration.todayMl}
            goal={hydration.goalMl}
            unit="ml"
            colorClassName="bg-sky-500"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              send(
                { type: "water", amountMl: 250 },
                "+250 ml of water logged.",
              )
            }
            className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
          >
            +250 ml
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              send(
                { type: "water", amountMl: 500 },
                "+500 ml of water logged.",
              )
            }
            className="rounded-xl border border-sky-300 bg-white px-4 py-2 text-sm font-semibold text-sky-700 transition hover:bg-sky-50 disabled:opacity-60"
          >
            +500 ml
          </button>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-zinc-500">Last 7 days</p>
          <div className="mt-2 flex h-24 items-end gap-2">
            {hydration.series.map((point) => (
              <div
                key={point.date}
                className="flex flex-1 flex-col items-center gap-1"
              >
                <div
                  className="w-full rounded-t bg-sky-400"
                  style={{
                    height: `${Math.max((point.ml / maxWater) * 100, 2)}%`,
                  }}
                  title={`${point.ml} ml on ${point.date}`}
                />
                <span className="text-[10px] text-zinc-500">
                  {formatDay(point.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
          <Moon className="size-4 text-indigo-500" aria-hidden="true" />
          Sleep &amp; energy
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          {sleep.latest
            ? `Last logged: ${sleep.latest.hours}h, energy ${sleep.latest.energy}/5.`
            : "No sleep logged yet."}
        </p>
        <form onSubmit={onSleepSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-zinc-600">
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
            <label className="text-xs font-medium text-zinc-600">
              Energy (1–5)
              <select name="energy" defaultValue="3" className={inputClass}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="submit"
            disabled={busy !== null}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy === "sleep" ? "Saving…" : "Log sleep"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-semibold text-zinc-900">
          <Scale className="size-4 text-amber-600" aria-hidden="true" />
          Weight
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          {weight.latest
            ? `Latest: ${weight.latest.weightKg} kg on ${new Date(
                weight.latest.createdAt,
              ).toLocaleDateString()}.`
            : "No weight logged yet."}
        </p>
        <form onSubmit={onWeightSubmit} className="mt-4 flex flex-wrap gap-2">
          <label className="flex-1 text-xs font-medium text-zinc-600">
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
          <button
            type="submit"
            disabled={busy !== null}
            className="self-end rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
          >
            {busy === "weight" ? "Saving…" : "Log weight"}
          </button>
        </form>

        {weight.series.length > 1 ? (
          <div className="mt-5 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={weight.series}
                accessibilityLayer
                margin={{ top: 4, right: 8, bottom: 0, left: -20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDay}
                  tick={{ fontSize: 10, fill: "#71717a" }}
                  interval={4}
                  tickLine={false}
                />
                <YAxis
                  domain={["dataMin - 2", "dataMax + 2"]}
                  tick={{ fontSize: 10, fill: "#71717a" }}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <Tooltip
                  labelFormatter={(value) => `Date: ${String(value)}`}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Line
                  type="monotone"
                  dataKey="kg"
                  name="Weight (kg)"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-4 text-xs text-zinc-500">
            Log at least two weigh-ins to see a trend line.
          </p>
        )}
      </section>
    </div>
  );
}
