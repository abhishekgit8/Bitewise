"use client";

import { useState } from "react";
import { X } from "lucide-react";

type TagInputProps = {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
};

export function TagInput({
  id,
  label,
  hint,
  placeholder,
  values,
  onChange,
}: TagInputProps) {
  const [draft, setDraft] = useState("");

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
        className="block text-sm font-medium text-zinc-800"
      >
        {label}
      </label>
      <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>

      {values.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <li key={value}>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-medium text-brand-800">
                {value}
                <button
                  type="button"
                  aria-label={`Remove ${value}`}
                  onClick={() =>
                    onChange(values.filter((item) => item !== value))
                  }
                  className="rounded-full p-0.5 transition hover:bg-brand-200"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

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
        className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
      />
      <p className="mt-1 text-[11px] text-zinc-500">
        Press Enter or comma to add. Backspace removes the last chip.
      </p>
    </div>
  );
}
