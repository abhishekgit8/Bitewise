import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <div className="hero-edge rounded-card border border-line bg-surface p-6 text-center shadow-soft">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Compass className="size-7" aria-hidden="true" />
        </span>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">
          404
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink">
          That page isn&apos;t on the menu
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          The link may be old, or the page moved. Everything you logged is still
          safe.
        </p>
        <Link href="/" className={buttonClasses("primary", "md", "mt-5")}>
          Back to today
        </Link>
      </div>
    </main>
  );
}
