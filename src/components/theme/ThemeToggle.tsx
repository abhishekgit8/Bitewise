"use client";

import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "bitewise-theme";

/**
 * Light/dark switch. The icon is chosen with CSS (`dark:`) instead of React
 * state so server and client markup always agree; the click handler reads the
 * real class from <html> and persists the choice.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = !root.classList.contains("dark");
    root.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Private mode can block storage; the theme still applies for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className={`grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface/80 text-ink-soft transition hover:bg-surface-muted hover:text-ink active:scale-95 ${className}`}
    >
      <Sun className="hidden size-5 dark:block" aria-hidden="true" />
      <Moon className="size-5 dark:hidden" aria-hidden="true" />
    </button>
  );
}
