"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Plus, Trash2 } from "lucide-react";
import { Ring } from "@/components/ui/Ring";
import { friendlyError, postJson, putJson } from "@/lib/client";
import type { NutritionAction } from "@/lib/schemas";
import type { NutritionSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";

function MacroFields() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {(
        [
          ["calories", "Calories", "1"],
          ["protein", "Protein (g)", "0.1"],
          ["carbs", "Carbs (g)", "0.1"],
          ["fat", "Fat (g)", "0.1"],
        ] as const
      ).map(([name, label, step]) => (
        <label key={name} className="text-xs font-medium text-zinc-600">
          {label}
          <input
            name={name}
            type="number"
            min="0"
            step={step}
            defaultValue={0}
            className={inputClass}
          />
        </label>
      ))}
    </div>
  );
}

function numberFrom(form: FormData, key: string): number {
  const value = Number(form.get(key) ?? 0);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function NutritionClient({ snapshot }: { snapshot: NutritionSnapshot }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function send(action: NutritionAction, message: string) {
    setBusy(action.action);
    setError(null);
    setNotice(null);
    try {
      await postJson("/api/nutrition", action);
      setNotice(message);
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  async function onMealSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const meal = {
      name: String(data.get("name") ?? "").trim(),
      calories: numberFrom(data, "calories"),
      protein: numberFrom(data, "protein"),
      carbs: numberFrom(data, "carbs"),
      fat: numberFrom(data, "fat"),
    };
    if (!meal.name) {
      setError("Give the meal a name first.");
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const intent =
      submitter instanceof HTMLButtonElement ? submitter.value : "log";

    await send(
      intent === "template"
        ? { action: "create_template", meal }
        : { action: "log_meal", meal },
      intent === "template" ? "Template saved." : "Meal logged.",
    );
    form.reset();
  }

  async function saveGoals(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy("goals");
    setError(null);
    setNotice(null);
    try {
      await putJson("/api/profile", {
        goals: {
          calorieGoal: Math.round(numberFrom(data, "calorieGoal")),
          proteinGoal: Math.round(numberFrom(data, "proteinGoal")),
          carbsGoal: Math.round(numberFrom(data, "carbsGoal")),
          fatGoal: Math.round(numberFrom(data, "fatGoal")),
          hydrationGoalMl: Math.round(numberFrom(data, "hydrationGoalMl")),
        },
      });
      setNotice("Daily goals updated.");
      router.refresh();
    } catch (cause) {
      setError(friendlyError(cause, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  }

  async function addSupplement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) return;
    await send({ action: "add_supplement", name }, `${name} added.`);
    form.reset();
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
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-zinc-900">Today&apos;s macros</h2>
          <span className="text-xs text-zinc-500">{snapshot.date}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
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

        <details className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <summary className="cursor-pointer text-sm font-medium text-zinc-700">
            Edit daily goals
          </summary>
          <form onSubmit={saveGoals} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(
                [
                  ["calorieGoal", "Calories"],
                  ["proteinGoal", "Protein (g)"],
                  ["carbsGoal", "Carbs (g)"],
                  ["fatGoal", "Fat (g)"],
                  ["hydrationGoalMl", "Water (ml)"],
                ] as const
              ).map(([name, label]) => (
                <label
                  key={name}
                  className="text-xs font-medium text-zinc-600"
                >
                  {label}
                  <input
                    name={name}
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={snapshot.goals[name]}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={busy === "goals"}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "goals" ? "Saving…" : "Save goals"}
            </button>
          </form>
        </details>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Log a meal</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Log it for today, or save it as a one-tap template.
        </p>
        <form onSubmit={onMealSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-zinc-600">
            Meal name
            <input
              name="name"
              type="text"
              required
              maxLength={120}
              placeholder="Chicken salad"
              className={inputClass}
            />
          </label>
          <MacroFields />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              value="log"
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="size-4" aria-hidden="true" />
              {busy === "log_meal" ? "Logging…" : "Log meal"}
            </button>
            <button
              type="submit"
              value="template"
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "create_template" ? "Saving…" : "Save as template"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">
          Today&apos;s meals{" "}
          <span className="text-sm font-normal text-zinc-500">
            ({snapshot.logs.length})
          </span>
        </h2>
        {snapshot.logs.length === 0 ? (
          <p className="mt-3 rounded-xl bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-500">
            Nothing logged yet today. Add your first meal above.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {snapshot.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {log.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {Math.round(log.calories)} kcal · P{" "}
                    {Math.round(log.protein)} · C {Math.round(log.carbs)} · F{" "}
                    {Math.round(log.fat)}
                    {log.source === "TEMPLATE" ? " · template" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${log.name}`}
                  disabled={busy !== null}
                  onClick={() =>
                    send(
                      { action: "delete_meal", id: log.id },
                      "Meal removed.",
                    )
                  }
                  className="rounded-lg p-2 text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Meal templates</h2>
        {snapshot.templates.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Save a meal as a template and it will show up here for one-tap
            logging.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {snapshot.templates.map((template) => (
              <li
                key={template.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">
                    {template.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {Math.round(template.calories)} kcal · P{" "}
                    {Math.round(template.protein)} · C{" "}
                    {Math.round(template.carbs)} · F {Math.round(template.fat)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      send(
                        {
                          action: "log_template",
                          templateId: template.id,
                        },
                        `${template.name} logged.`,
                      )
                    }
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                  >
                    Log
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${template.name} template`}
                    disabled={busy !== null}
                    onClick={() =>
                      send(
                        {
                          action: "delete_template",
                          templateId: template.id,
                        },
                        "Template removed.",
                      )
                    }
                    className="rounded-lg p-2 text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-zinc-900">Supplements</h2>
        <form onSubmit={addSupplement} className="mt-3 flex gap-2">
          <label className="sr-only" htmlFor="supplement-name">
            Supplement name
          </label>
          <input
            id="supplement-name"
            name="name"
            type="text"
            required
            maxLength={120}
            placeholder="Vitamin D"
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
          <button
            type="submit"
            disabled={busy !== null}
            className="rounded-xl bg-zinc-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-60"
          >
            Add
          </button>
        </form>

        {snapshot.supplements.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Add the supplements you take and check them off daily. Streaks build
            automatically.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {snapshot.supplements.map((supplement) => (
              <li
                key={supplement.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <label className="flex min-w-0 flex-1 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={supplement.takenToday}
                    disabled={busy !== null}
                    onChange={(event) =>
                      send(
                        {
                          action: "toggle_supplement",
                          id: supplement.id,
                          taken: event.target.checked,
                        },
                        event.target.checked
                          ? `${supplement.name} checked off.`
                          : `${supplement.name} un-checked.`,
                      )
                    }
                    className="size-4 rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-zinc-900">
                      {supplement.name}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-zinc-500">
                      <Flame className="size-3" aria-hidden="true" />
                      {supplement.streak} day
                      {supplement.streak === 1 ? "" : "s"} streak
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove ${supplement.name}`}
                  disabled={busy !== null}
                  onClick={() =>
                    send(
                      { action: "delete_supplement", id: supplement.id },
                      `${supplement.name} removed.`,
                    )
                  }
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
