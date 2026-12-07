import { Flame } from "lucide-react";

/** Supplement streak badge: flame lights up once a streak exists. */
export function StreakFlame({ days }: { days: number }) {
  const active = days > 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        active
          ? "bg-[var(--nutrition-soft)] text-[var(--nutrition-ink)]"
          : "bg-surface-muted text-ink-soft"
      }`}
      title={active ? `${days} day streak` : "No streak yet"}
    >
      <Flame
        className={`size-3.5 ${active ? "animate-flicker text-[var(--nutrition)]" : ""}`}
        aria-hidden="true"
      />
      {days} day{days === 1 ? "" : "s"}
      <span className="sr-only"> streak</span>
    </span>
  );
}
