import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck, Sparkles } from "lucide-react";
import { auth, signIn } from "@/auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { EmailAuthForm } from "@/components/auth/EmailAuthForm";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Create account",
};

/** Only allow same-origin relative paths as a post-signup destination. */
function safeNextPath(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const googleConfigured = !/^(local-dev|your-google)/.test(env.AUTH_GOOGLE_ID);

  async function signUpWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: nextPath });
  }

  return (
    <AuthShell
      title="Create your account"
      description="Start tracking meals, workouts, supplements and safety checks. Pick your user mode right after sign-up."
    >
      <EmailAuthForm mode="signup" nextPath={nextPath} />

      {googleConfigured ? (
        <>
          <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
            or
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
          </div>
          <form action={signUpWithGoogle}>
            <SubmitButton
              variant="secondary"
              size="lg"
              pendingLabel="Opening Google…"
              className="w-full border-line-strong bg-surface text-ink shadow-soft"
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
            </SubmitButton>
          </form>
        </>
      ) : null}

      <div className="mt-6 grid gap-2 text-xs text-ink-soft">
        <p className="flex items-center gap-2">
          <Sparkles
            className="size-3.5 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          Free to start — no card required.
        </p>
        <p className="flex items-start gap-2">
          <ShieldCheck
            className="mt-0.5 size-3.5 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          Your safety profile is private and never shared with other users.
        </p>
      </div>
    </AuthShell>
  );
}
