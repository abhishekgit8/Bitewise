import type { ReactNode } from "react";

type PageHeaderProps = {
  emoji: string;
  title: string;
  description: string;
  /** Section accent: nutrition | workouts | interactions | scanner | trackers */
  accent?: string;
  action?: ReactNode;
};

export function PageHeader({
  emoji,
  title,
  description,
  accent,
  action,
}: PageHeaderProps) {
  return (
    <header
      data-accent={accent}
      className="hero-edge relative mb-8 flex items-start gap-3 overflow-hidden rounded-card border border-line bg-surface/75 p-5 shadow-soft backdrop-blur-sm sm:gap-4 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-16 size-44 rounded-full bg-[var(--accent)] opacity-15 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--accent-soft)] text-2xl shadow-sm sm:size-14 sm:text-3xl"
      >
        {emoji}
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 max-w-prose text-sm leading-6 text-ink-soft">
          {description}
        </p>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </header>
  );
}
