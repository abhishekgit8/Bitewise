"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Trash2, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Ring } from "@/components/ui/Ring";
import { StreakFlame } from "@/components/ui/StreakFlame";
import { useToast } from "@/components/ui/Toast";
import { friendlyError, postJson, putJson } from "@/lib/client";
import type { NutritionAction } from "@/lib/schemas";
import type { NutritionSnapshot } from "@/lib/queries";

const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";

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
        <label
          key={name}
          className="text-xs font-semibold text-ink-soft"
        >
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
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(action: NutritionAction, message: string) {
    setBusy(action.action);
    setError(null);
    try {
      await postJson("/api/nutrition", action);
      toast.show(message);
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
      toast.show("Daily goals updated.");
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
    <div className="space-y-5" data-accent="nutrition">
      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}

      <Card accent="nutrition" hero className="overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Sparkles
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
            Today&apos;s macros
          </h2>
          <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-muted">
            {snapshot.date}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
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
          />
          <Ring
            label="Carbs"
            value={snapshot.totals.carbs}
            goal={snapshot.goals.carbsGoal}
            unit="g"
            color="var(--trackers)"
          />
          <Ring
            label="Fat"
            value={snapshot.totals.fat}
            goal={snapshot.goals.fatGoal}
            unit="g"
            color="var(--workouts)"
          />
        </div>

        <details className="mt-5 rounded-2xl border border-line bg-surface-soft p-4">
          <summary className="cursor-pointer rounded-lg text-sm font-semibold text-ink-soft transition hover:text-ink">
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
                  className="text-xs font-semibold text-ink-soft"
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
            <Button type="submit" variant="accent" disabled={busy === "goals"}>
              {busy === "goals" ? "Saving…" : "Save goals"}
            </Button>
          </form>
        </details>
      </Card>

      <Card accent="nutrition">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Plus
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
        >
          Log a meal
        </CardTitle>
        <p className="mt-1 text-xs text-ink-muted">
          Log it for today, or save it as a one-tap template.
        </p>
        <form onSubmit={onMealSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-ink-soft">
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
            <Button
              type="submit"
              value="log"
              variant="accent"
              disabled={busy !== null}
            >
              <Plus className="size-4" aria-hidden="true" />
              {busy === "log_meal" ? "Logging…" : "Log meal"}
            </Button>
            <Button
              type="submit"
              value="template"
              variant="secondary"
              disabled={busy !== null}
            >
              {busy === "create_template" ? "Saving…" : "Save as template"}
            </Button>
          </div>
        </form>
      </Card>

      <Card accent="nutrition">
        <CardTitle
          action={
            <span className="text-xs font-semibold text-ink-muted">
              {snapshot.logs.length} today
            </span>
          }
        >
          Today&apos;s meals
        </CardTitle>
        {snapshot.logs.length === 0 ? (
          <EmptyState
            emoji="🍽️"
            title="Nothing logged yet today"
            description="Add your first meal above and the macro rings will start filling up."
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
                  <p className="truncate text-sm font-semibold text-ink">
                    {log.name}
                  </p>
                  <p className="text-xs text-ink-muted">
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
                  className="grid size-11 place-items-center rounded-xl text-ink-muted transition hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card accent="nutrition">
        <CardTitle
          icon={
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <UtensilsCrossed
                className="size-4 text-[var(--accent)]"
                aria-hidden="true"
              />
            </span>
          }
        >
          Meal templates
        </CardTitle>
        {snapshot.templates.length === 0 ? (
          <EmptyState
            emoji="📌"
            title="No templates yet"
            description="Save a meal as a template and it appears here for one-tap logging."
            className="mt-3"
          />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {snapshot.templates.map((template) => (
              <li
                key={template.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {template.name}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {Math.round(template.calories)} kcal · P{" "}
                    {Math.round(template.protein)} · C{" "}
                    {Math.round(template.carbs)} · F {Math.round(template.fat)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="accent"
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
                  >
                    Log
                  </Button>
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
                    className="grid size-11 place-items-center rounded-xl text-ink-muted transition hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card accent="nutrition">
        <CardTitle>Supplements</CardTitle>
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
            className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
          />
          <Button type="submit" variant="accent" disabled={busy !== null}>
            Add
          </Button>
        </form>

        {snapshot.supplements.length === 0 ? (
          <EmptyState
            emoji="💊"
            title="No supplements yet"
            description="Add the ones you take and check them off daily — streaks build automatically."
            className="mt-3"
          />
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {snapshot.supplements.map((supplement) => (
              <li
                key={supplement.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm">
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
                    className="size-5 rounded-md border-line text-[var(--accent)] accent-[var(--accent)]"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold text-ink">
                        {supplement.name}
                      </span>
                      <StreakFlame days={supplement.streak} />
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      {supplement.takenToday
                        ? "Done for today ✨"
                        : "Tap to check off"}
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
