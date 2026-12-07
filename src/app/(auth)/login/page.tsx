import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Leaf, ShieldCheck, Sparkles } from "lucide-react";
import { auth, signIn } from "@/auth";
import { ClearCacheOnLogin } from "@/components/pwa/ClearCacheOnLogin";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { buttonClasses } from "@/components/ui/Button";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Sign in",
};

const AUTH_ERRORS: Record<string, string> = {
  OAuthSignin: "We couldn't start Google sign-in. Please try again.",
  OAuthCallback: "Google sign-in didn't finish. Please try again.",
  OAuthAccountNotLinked:
    "That email is already linked to a different sign-in method.",
  AccessDenied: "Access was denied. If you closed the Google window, try again.",
  Configuration: "Sign-in isn't configured correctly on this deployment.",
  Verification: "That sign-in link has expired. Please try again.",
};

const DEFAULT_ERROR = "Something went wrong signing you in. Please try again.";

/** Only allow same-origin relative paths as a post-login destination. */
function safeNextPath(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const errorMessage = params.error
    ? (AUTH_ERRORS[params.error] ?? DEFAULT_ERROR)
    : null;
  const googleConfigured = !/^(local-dev|your-google)/.test(env.AUTH_GOOGLE_ID);

  async function signInWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: nextPath });
  }

  return (
    <main className="pt-safe pb-safe relative isolate mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center overflow-hidden px-4 py-10">
      <ClearCacheOnLogin />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 -z-10 size-72 rounded-full bg-[var(--brand-1)] opacity-20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-16 -z-10 size-72 rounded-full bg-[var(--brand-3)] opacity-15 blur-3xl"
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="brand-surface grid size-11 place-items-center rounded-2xl text-white shadow-glow">
            <Leaf className="size-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight text-ink">
            Bite<span className="brand-text">Wise</span>
          </span>
        </div>
        <ThemeToggle />
      </div>

      <h1 className="mt-10 font-display text-[34px] font-extrabold leading-tight tracking-tight text-ink">
        Welcome back
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft">
        Sign in to keep your nutrition, workouts and safety profile in sync
        across devices. Your session stays signed in for 60 days, so daily life
        just keeps flowing.
      </p>

      {errorMessage ? (
        <p
          role="alert"
          className="status-danger mt-5 rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {errorMessage}
        </p>
      ) : null}

      {googleConfigured ? null : (
        <p className="status-caution mt-5 rounded-2xl border px-4 py-3 text-sm">
          Google OAuth keys aren&apos;t configured yet. Add{" "}
          <code className="font-mono text-xs">AUTH_GOOGLE_ID</code> and{" "}
          <code className="font-mono text-xs">AUTH_GOOGLE_SECRET</code> to{" "}
          <code className="font-mono text-xs">.env</code> to enable sign-in.
        </p>
      )}

      <form action={signInWithGoogle} className="mt-6">
        <button
          type="submit"
          className={buttonClasses(
            "secondary",
            "lg",
            "w-full border-line-strong bg-surface text-ink shadow-soft",
          )}
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
            />
          </svg>
          Continue with Google
        </button>
      </form>

      <div className="mt-6 grid gap-2 text-xs text-ink-soft">
        <p className="flex items-center gap-2">
          <Sparkles
            className="size-3.5 shrink-0 text-brand-500"
            aria-hidden="true"
          />
          Friendly, AI-assisted checks — never a replacement for your doctor.
        </p>
        <p className="flex items-start gap-2">
          <ShieldCheck
            className="mt-0.5 size-3.5 shrink-0 text-brand-500"
            aria-hidden="true"
          />
          Your medications and allergies stay private to your account.
        </p>
      </div>

      <p className="mt-6 text-xs leading-5 text-ink-muted">
        By continuing you agree to use BiteWise as an informational tool only.
        It is not a medical device and does not replace your doctor or
        pharmacist.
      </p>
    </main>
  );
}
