"use client";

import { useRef, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

/**
 * Signs the user out through the session API, then does a full navigation so
 * no authenticated UI or client cache survives in history.
 */
export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function signOut() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      let response: Response | null = null;
      try {
        response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeout);
      }

      if (!response?.ok) {
        throw new Error("Sign-out request failed");
      }

      // Stay disabled/spinning through navigation so repeat clicks are ignored.
      window.location.replace("/login?loggedOut=1");
    } catch {
      inFlight.current = false;
      setBusy(false);
      toast.show(
        "Couldn't sign you out. Check your connection and try again.",
        "error",
      );
    }
  }

  return (
    <button
      type="button"
      onClick={() => void signOut()}
      disabled={busy}
      aria-busy={busy || undefined}
      className={`inline-flex items-center gap-2 rounded-2xl font-semibold text-ink-soft transition hover:bg-surface-muted hover:text-ink active:scale-95 disabled:cursor-not-allowed disabled:opacity-70 disabled:active:scale-100 ${
        compact
          ? "size-11 justify-center border border-line bg-surface/80"
          : "w-full px-3 py-2 text-sm"
      }`}
    >
      {busy ? (
        <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="size-[18px]" aria-hidden="true" />
      )}
      <span className={compact ? "sr-only" : ""}>
        {busy ? "Signing out…" : "Sign out"}
      </span>
    </button>
  );
}
