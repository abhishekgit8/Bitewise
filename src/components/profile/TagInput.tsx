"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

type TagInputProps = {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
};

/** Chip editor for medications/allergies: pills pop in and out on change. */
export function TagInput({
  id,
  label,
  hint,
  placeholder,
  values,
  onChange,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  const reduceMotion = useReducedMotion() ?? false;

  function addDraft(raw: string) {
    const value = raw.replace(/,/g, " ").trim();
    if (!value) return;
    const duplicate = values.some(
      (item) => item.toLowerCase() === value.toLowerCase(),
    );
    if (!duplicate) onChange([...values, value]);
    setDraft("");
  }

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-ink"
      >
        {label}
      </label>
      <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>

      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        <AnimatePresence initial={false}>
          {values.map((value) => (
            <motion.li
              key={value}
              layout={!reduceMotion}
              initial={reduceMotion ? false : { scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? undefined : { scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <span className="accent-pill inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1 text-xs font-semibold">
                {value}
                <button
                  type="button"
                  aria-label={`Remove ${value}`}
                  onClick={() =>
                    onChange(values.filter((item) => item !== value))
                  }
                  className="relative rounded-full p-1 transition hover:bg-black/10 after:absolute after:-inset-2 dark:hover:bg-white/15"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            </motion.li>
          ))}
        </AnimatePresence>

        {values.length === 0 ? (
          <li className="text-xs italic text-ink-muted">Nothing added yet.</li>
        ) : null}
      </ul>

      <input
        id={id}
        type="text"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            addDraft(draft);
          } else if (
            event.key === "Backspace" &&
            draft.length === 0 &&
            values.length > 0
          ) {
            onChange(values.slice(0, -1));
          }
        }}
        onBlur={() => addDraft(draft)}
        placeholder={placeholder}
        className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
      />
      <p className="mt-1 text-[11px] text-ink-muted">
        Press Enter or comma to add. Backspace removes the last one.
      </p>
    </div>
  );
}
