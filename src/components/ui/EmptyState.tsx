import type { ReactNode } from "react";

type EmptyStateProps = {
  emoji: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

/** Friendly nothing-here-yet panel. Always offers a next step. */
export function EmptyState({
  emoji,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface-soft px-5 py-8 text-center ${className}`}
    >
      <span
        aria-hidden="true"
        className="animate-float text-3xl drop-shadow-sm"
      >
        {emoji}
      </span>
      <p className="font-display text-sm font-bold text-ink">{title}</p>
      <p className="max-w-xs text-xs leading-5 text-ink-soft">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
