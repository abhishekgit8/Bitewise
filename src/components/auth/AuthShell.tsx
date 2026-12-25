import type { ReactNode } from "react";
import Link from "next/link";
import { Leaf } from "lucide-react";
import { ClearCacheOnLogin } from "@/components/pwa/ClearCacheOnLogin";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/** Shared layout for the login and signup screens. */
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <main className="pt-safe pb-safe px-safe relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center overflow-hidden py-8 sm:py-10">
      <ClearCacheOnLogin />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 -z-10 size-72 rounded-full bg-[var(--brand-2)] opacity-20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-16 -z-10 size-72 rounded-full bg-[var(--brand-3)] opacity-15 blur-3xl"
      />

      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2.5 rounded-2xl"
          aria-label="BiteWise home"
        >
          <span className="brand-surface grid size-11 place-items-center rounded-2xl text-white shadow-glow">
            <Leaf className="size-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight text-ink">
            Bite<span className="brand-text">Wise</span>
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <h1 className="mt-8 font-display text-[32px] font-extrabold leading-tight tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft">{description}</p>

      <div className="mt-6 rounded-card border border-line bg-surface/85 p-5 shadow-soft backdrop-blur-sm sm:p-6">
        {children}
      </div>

      <p className="mt-5 text-xs leading-5 text-ink-muted">
        AI-assisted informational guidance, not medical advice. BiteWise is not
        a medical device — consult your doctor or pharmacist about medications,
        allergies and diet changes.
      </p>
    </main>
  );
}
