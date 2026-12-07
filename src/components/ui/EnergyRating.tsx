"use client";

import { useState } from "react";
import { Star } from "lucide-react";

const LABELS = ["Drained", "Low", "Okay", "Good", "Buzzing"];

/** 1–5 energy rating as tappable stars; submits as a normal radio group. */
export function EnergyRating({
  name = "energy",
  defaultValue = 3,
}: {
  name?: string;
  defaultValue?: number;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <fieldset>
      <legend className="text-xs font-semibold text-ink-soft">
        Energy today
      </legend>
      <div className="mt-1 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((score) => {
          const active = score <= value;
          return (
            <label key={score} className="cursor-pointer">
              <input
                type="radio"
                name={name}
                value={score}
                checked={value === score}
                onChange={() => setValue(score)}
                aria-label={`Energy ${score} of 5 — ${LABELS[score - 1]}`}
                className="peer sr-only"
              />
              <span
                className={`grid size-11 place-items-center rounded-xl border transition active:scale-95 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)] ${
                  active
                    ? "border-[var(--trackers)] bg-[var(--trackers-soft)] text-[var(--trackers)]"
                    : "border-line bg-surface text-ink-muted hover:bg-surface-muted"
                }`}
              >
                <Star
                  className="size-5"
                  fill={active ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </span>
            </label>
          );
        })}
        <span className="ml-1 text-xs font-semibold text-ink-soft">
          {LABELS[value - 1]}
        </span>
      </div>
    </fieldset>
  );
}
