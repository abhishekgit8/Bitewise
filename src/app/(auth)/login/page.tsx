import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Leaf } from "lucide-react";
import { auth, signIn } from "@/auth";
import { ClearCacheOnLogin } from "@/components/pwa/ClearCacheOnLogin";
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
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <ClearCacheOnLogin />
      <div className="flex items-center gap-2">
        <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white">
          <Leaf className="size-5" aria-hidden="true" />
        </span>
        <span className="text-xl font-semibold tracking-tight">VitalPlate</span>
      </div>

      <h1 className="mt-8 text-2xl font-semibold tracking-tight">
        Welcome back
      </h1>
      <p className="mt-2 text-sm leading-6 text-zinc-600">
        Sign in to keep your nutrition, workouts and safety profile in sync
        across devices. Your session stays signed in for 60 days.
      </p>

      {errorMessage ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {errorMessage}
        </p>
      ) : null}

      {googleConfigured ? null : (
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Google OAuth keys aren&apos;t configured yet. Add{" "}
          <code className="font-mono text-xs">AUTH_GOOGLE_ID</code> and{" "}
          <code className="font-mono text-xs">AUTH_GOOGLE_SECRET</code> to{" "}
          <code className="font-mono text-xs">.env</code> to enable sign-in.
        </p>
      )}

      <form action={signInWithGoogle} className="mt-6">
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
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

      <p className="mt-6 text-xs leading-5 text-zinc-500">
        By continuing you agree to use VitalPlate as an informational tool only.
        It is not a medical device and does not replace your doctor or
        pharmacist.
      </p>
    </main>
  );
}
