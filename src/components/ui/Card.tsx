import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  className?: string;
  /** Adds the soft gradient hairline used on hero cards. */
  hero?: boolean;
  /** Opts the card into a section accent (nutrition/workouts/...). */
  accent?: string;
};

/** The base surface for every panel in the app. */
export function Card({
  children,
  className = "",
  hero = false,
  accent,
}: CardProps) {
  return (
    <section
      data-accent={accent}
      className={`rounded-card border border-line bg-surface p-5 shadow-soft ${
        hero ? "hero-edge" : ""
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  icon,
  children,
  action,
}: {
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        {icon}
        {children}
      </h2>
      {action}
    </div>
  );
}
