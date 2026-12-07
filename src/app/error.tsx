"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";

/**
 * Route-level error boundary for the root segment.
 *
 * Catches render/data errors in pages that are not inside the authenticated
 * shell (the login page and the offline page). The authenticated shell has its
 * own boundary in `src/app/(app)/error.tsx` so navigation stays visible.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the digest only — never the message, which could contain user data.
    console.error("Unhandled route error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <div className="hero-edge rounded-card border border-line bg-surface p-6 text-center shadow-soft">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--caution-soft)] text-[var(--caution-ink)]">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
          Something slipped off the plate
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          This page hit an unexpected snag. Your saved data is safe. Try again,
          or head back home.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={reset}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
          <Link href="/" className={buttonClasses("secondary", "md")}>
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
