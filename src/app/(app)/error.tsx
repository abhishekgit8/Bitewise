"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";

/**
 * Error boundary inside the authenticated shell. The sidebar/bottom nav stays
 * mounted, so a failed page never strands the user.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled app route error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-md py-16">
      <div className="hero-edge rounded-card border border-line bg-surface p-6 text-center shadow-soft">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--caution-soft)] text-[var(--caution-ink)]">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
          This screen hit a snag
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          Nothing you logged was lost. Try loading this page again, or switch to
          another tab.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={reset}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
          <Link href="/" className={buttonClasses("secondary", "md")}>
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
