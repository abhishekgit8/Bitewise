"use client";

import { Leaf, Sparkles } from "lucide-react";
import { UserModePicker } from "@/components/profile/UserModePicker";

/**
 * Shown on every app screen until the user picks a mode. Choosing one saves
 * immediately and `router.refresh()` re-renders the layout without the gate.
 */
export function UserModeGate() {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-mode-gate-title"
    >
      <div className="glass my-auto w-full max-w-xl rounded-card border border-line p-5 shadow-lift sm:p-7">
        <div className="flex items-start gap-3">
          <span className="brand-surface grid size-11 shrink-0 place-items-center rounded-2xl text-white shadow-glow">
            <Leaf className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">
              <Sparkles className="size-3.5" aria-hidden="true" />
              One quick step
            </p>
            <h2
              id="user-mode-gate-title"
              className="mt-1 font-display text-2xl font-extrabold leading-tight text-ink"
            >
              How will you use BiteWise?
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-ink-soft">
              This tailors food and barcode checks to your routine. You can
              change it anytime in Profile.
            </p>
          </div>
        </div>

        <div className="mt-5">
          <UserModePicker initialMode={null} variant="gate" />
        </div>
      </div>
    </div>
  );
}
