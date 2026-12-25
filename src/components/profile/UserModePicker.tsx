"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pill, Salad, Sparkles, type LucideIcon } from "lucide-react";
import { putJson } from "@/lib/client";
import { USER_MODES, USER_MODE_META, type UserMode } from "@/lib/userMode";
import { useToast } from "@/components/ui/Toast";

const MODE_ICONS: Record<UserMode, LucideIcon> = {
  NORMAL: Salad,
  MEDICATION: Pill,
  SUPPLEMENT: Sparkles,
};

type UserModePickerProps = {
  initialMode: UserMode | null;
  /** Compact tiles used inside the onboarding gate vs. full cards on /profile. */
  variant?: "gate" | "profile";
  onSaved?: (mode: UserMode) => void;
};

/**
 * Lets the user pick how they use BiteWise. Saving goes through the profile
 * PUT route so `userMode` is persisted with the rest of the profile.
 */
export function UserModePicker({
  initialMode,
  variant = "profile",
  onSaved,
}: UserModePickerProps) {
  const router = useRouter();
  const toast = useToast();
  const [savedMode, setSavedMode] = useState<UserMode | null>(initialMode);
  const [busyMode, setBusyMode] = useState<UserMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(mode: UserMode) {
    if (busyMode) return;
    if (mode === savedMode) {
      onSaved?.(mode);
      return;
    }

    setBusyMode(mode);
    setError(null);
    try {
      await putJson("/api/profile", { userMode: mode });
      setSavedMode(mode);
      toast.show(`Switched to ${USER_MODE_META[mode].label}.`);
      onSaved?.(mode);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Couldn't save your mode. Please try again.",
      );
    } finally {
      setBusyMode(null);
    }
  }

  return (
    <div>
      <div
        className={`grid gap-2.5 ${
          variant === "gate" ? "sm:grid-cols-3" : "sm:grid-cols-3"
        }`}
        role="group"
        aria-label="Choose how you use BiteWise"
      >
        {USER_MODES.map((mode) => {
          const meta = USER_MODE_META[mode];
          const Icon = MODE_ICONS[mode];
          const active = savedMode === mode;
          const busy = busyMode === mode;
          const disabled = busyMode !== null;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => void choose(mode)}
              disabled={disabled}
              aria-pressed={active}
              aria-busy={busy || undefined}
              className={`group relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 ${
                active
                  ? "border-brand-500 bg-brand-50 shadow-soft dark:bg-brand-900/30"
                  : "border-line bg-surface hover:border-line-strong hover:bg-surface-soft"
              }`}
            >
              <span
                className={`grid size-9 place-items-center rounded-xl ${
                  active
                    ? "bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200"
                    : "bg-surface-muted text-ink-soft"
                }`}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Icon className="size-4" aria-hidden="true" />
                )}
              </span>
              <span className="mt-2.5 text-sm font-bold text-ink">
                {meta.label}
              </span>
              <span className="mt-1 text-xs leading-5 text-ink-soft">
                {variant === "gate" ? meta.checkHint : meta.description}
              </span>
              {active ? (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                  <Check className="size-3" aria-hidden="true" />
                  Current mode
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="status-danger animate-pop mt-3 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
