import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, type LucideIcon } from "lucide-react";

type BentoCardProps = {
  href: string;
  /** Section accent: nutrition | workouts | interactions | scanner | trackers */
  accent: string;
  icon: LucideIcon;
  eyebrow: string;
  /** The big number / headline value. */
  children: ReactNode;
  className?: string;
  cta?: string;
};

/**
 * Dashboard tile: gradient header strip, accent icon, one big number and a
 * quiet caption. Whole tile is a link, so the tap target is generous.
 */
export function BentoCard({
  href,
  accent,
  icon: Icon,
  eyebrow,
  children,
  className = "",
  cta,
}: BentoCardProps) {
  return (
    <Link
      href={href}
      data-accent={accent}
      className={`group relative flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift ${className}`}
    >
      <span aria-hidden="true" className="accent-strip h-1.5 w-full" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-ink)]">
            <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
              <Icon className="size-4 text-[var(--accent)]" aria-hidden="true" />
            </span>
            {eyebrow}
          </span>
          <span className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted transition group-hover:text-ink-soft">
            {cta}
            <ArrowRight
              className="size-3.5 transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-end">{children}</div>
      </div>
    </Link>
  );
}
