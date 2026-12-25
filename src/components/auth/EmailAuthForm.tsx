"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { signInSchema, signUpSchema } from "@/lib/schemas";

type EmailAuthFormProps = {
  mode: "signin" | "signup";
  nextPath: string;
};

const inputBase =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-sm transition placeholder:text-ink-muted/70 hover:border-line-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";

export function EmailAuthForm({ mode, nextPath }: EmailAuthFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const payload =
      mode === "signup"
        ? { name: name.trim() || undefined, email, password }
        : { email, password };

    const parsed =
      mode === "signup"
        ? signUpSchema.safeParse(payload)
        : signInSchema.safeParse(payload);

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Check your details and try again.",
      );
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(
        mode === "signup" ? "/api/auth/signup" : "/api/auth/login",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(parsed.data),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Something went wrong. Please try again.",
        );
        setBusy(false);
        return;
      }

      // Full navigation so the new session cookie is visible to server components.
      window.location.assign(nextPath);
    } catch {
      setError(
        typeof navigator !== "undefined" && navigator.onLine === false
          ? "You look offline. Reconnect and try again."
          : "Couldn't reach BiteWise. Check your connection and try again.",
      );
      setBusy(false);
    }
  }

  const switchHref =
    mode === "signin"
      ? `/signup?next=${encodeURIComponent(nextPath)}`
      : `/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <div>
      <form
        onSubmit={onSubmit}
        noValidate
        aria-busy={busy || undefined}
        className="space-y-3.5"
      >
        {mode === "signup" ? (
          <label className="block text-xs font-semibold text-ink-soft">
            Name <span className="font-normal text-ink-muted">(optional)</span>
            <div className="relative mt-1">
              <UserRound
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                placeholder="Alex"
                disabled={busy}
                className={`${inputBase} pl-9`}
              />
            </div>
          </label>
        ) : null}

        <label className="block text-xs font-semibold text-ink-soft">
          Email
          <div className="relative mt-1">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="email"
              name="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              placeholder="you@example.com"
              disabled={busy}
              className={`${inputBase} pl-9`}
            />
          </div>
        </label>

        <label className="block text-xs font-semibold text-ink-soft">
          Password
          <div className="relative mt-1">
            <LockKeyhole
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              maxLength={128}
              placeholder={
                mode === "signup" ? "8+ chars, letter & number" : "••••••••"
              }
              disabled={busy}
              className={`${inputBase} pl-9 pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              disabled={busy}
              className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </label>

        {mode === "signup" ? (
          <p className="text-[11px] leading-5 text-ink-muted">
            Use at least 8 characters with one letter and one number. Your
            session stays signed in for 60 days.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="status-danger animate-pop rounded-2xl border px-4 py-3 text-sm font-medium"
          >
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={busy}
          aria-busy={busy || undefined}
          className="w-full"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {busy
            ? mode === "signup"
              ? "Creating your account…"
              : "Signing you in…"
            : mode === "signup"
              ? "Create account"
              : "Sign in with email"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-ink-soft">
        {mode === "signin" ? "New to BiteWise?" : "Already have an account?"}{" "}
        <Link
          href={switchHref}
          className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
        >
          {mode === "signin" ? "Create an account" : "Sign in instead"}
        </Link>
      </p>
    </div>
  );
}
