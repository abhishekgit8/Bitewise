import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Camera,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Leaf,
  LockKeyhole,
  Pill,
  Salad,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { buttonClasses } from "@/components/ui/Button";

type Feature = {
  icon: LucideIcon;
  accent: string;
  eyebrow: string;
  title: string;
  description: string;
};

const FEATURES: Feature[] = [
  {
    icon: Salad,
    accent: "nutrition",
    eyebrow: "Daily nutrition",
    title: "Macros and supplements, simplified",
    description:
      "Progress rings for calories, protein, carbs and fats, one-tap meal templates, and a supplement checklist with streaks.",
  },
  {
    icon: Dumbbell,
    accent: "workouts",
    eyebrow: "Bodyweight workouts",
    title: "Log a set in seconds",
    description:
      "Push-ups, pull-ups, sit-ups, jumping jacks and runs with personal records and a 30-day volume trend.",
  },
  {
    icon: ShieldCheck,
    accent: "interactions",
    eyebrow: "AI food check",
    title: "Check food against your profile",
    description:
      "Type a dish or snap a photo. BiteWise compares it with your medications, allergies and sensitivities — and errs on the side of caution.",
  },
  {
    icon: ScanBarcode,
    accent: "scanner",
    eyebrow: "Barcode scanner",
    title: "A personalised grocery score",
    description:
      "Scan a barcode or enter it manually for allergy alerts, medication flags, clear pros and cons, and one-tap nutrition logging.",
  },
  {
    icon: Droplets,
    accent: "trackers",
    eyebrow: "Daily trackers",
    title: "Hydration, sleep and weight",
    description:
      "Quick water adds, sleep + energy check-ins and a weight trend chart — all with empty states that tell you what to do next.",
  },
];

const HIGHLIGHTS = [
  {
    icon: LockKeyhole,
    title: "Private to each account",
    description:
      "Every log, profile and cache lookup is scoped to your user id. Medication and allergy details are never written to logs or cache keys.",
  },
  {
    icon: WifiOff,
    title: "Installable PWA",
    description:
      "Add BiteWise to your home screen. The app shell stays available offline, and a 60-day rolling session keeps you signed in.",
  },
  {
    icon: Sparkles,
    title: "Graceful AI fallback",
    description:
      "If a free AI provider is rate-limited or napping, you get a friendly sleeping screen — never a crash or raw error.",
  },
  {
    icon: BellRing,
    title: "Cached for speed",
    description:
      "Repeated food checks and product lookups are served from layered caches, cutting latency and protecting shared AI quotas.",
  },
];

function BrandMark() {
  return (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-2.5 rounded-2xl"
      aria-label="BiteWise home"
    >
      <span className="brand-surface grid size-10 place-items-center rounded-2xl text-white shadow-glow">
        <Leaf className="size-5" aria-hidden="true" />
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight text-ink">
        Bite<span className="brand-text">Wise</span>
      </span>
    </Link>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="glass pt-safe sticky top-0 z-40 border-b border-line/70">
        <div className="px-safe mx-auto flex max-w-6xl items-center justify-between gap-3 py-2.5 sm:py-3">
          <BrandMark />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonClasses(
                "ghost",
                "md",
                "hidden sm:inline-flex",
              )}
            >
              Sign in
            </Link>
            <Link href="/signup" className={buttonClasses("primary", "md")}>
              Get started
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate px-safe mx-auto max-w-6xl pb-14 pt-10 sm:pb-20 sm:pt-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-0 -z-10 size-80 rounded-full bg-[var(--brand-2)] opacity-20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-24 -z-10 size-80 rounded-full bg-[var(--brand-3)] opacity-15 blur-3xl"
          />

          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft shadow-soft backdrop-blur-sm">
                <Sparkles
                  className="size-3.5 text-brand-600"
                  aria-hidden="true"
                />
                Personal health, nutrition &amp; food safety
              </p>

              <h1 className="mt-5 font-display text-[40px] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-[58px]">
                Eat with confidence.{" "}
                <span className="brand-text">Track what matters.</span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-7 text-ink-soft sm:text-lg">
                BiteWise brings your daily nutrition, workouts, supplements and
                personal safety profile together — then checks the food on your
                plate against your medications and allergies in plain English.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/signup"
                  className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
                >
                  Create your free account
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonClasses("secondary", "lg", "w-full sm:w-auto")}
                >
                  Sign in
                </Link>
              </div>

              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-ink-soft">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2
                    className="size-4 text-[var(--safe)]"
                    aria-hidden="true"
                  />
                  60-day rolling session
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2
                    className="size-4 text-[var(--safe)]"
                    aria-hidden="true"
                  />
                  Installable PWA with offline shell
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2
                    className="size-4 text-[var(--safe)]"
                    aria-hidden="true"
                  />
                  Google or email + password
                </li>
              </ul>
            </div>

            <div
              aria-hidden="true"
              className="relative mx-auto w-full max-w-md"
            >
              <div className="absolute -right-4 -top-4 size-24 rounded-full bg-[var(--brand-3)]/20 blur-2xl" />
              <div className="relative rounded-card border border-line bg-surface p-5 shadow-lift sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                    Today&apos;s snapshot
                  </span>
                  <span className="rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold text-safe-ink">
                    On track
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2">
                  {[
                    ["Calories", "1,640", "bg-[var(--nutrition)]"],
                    ["Protein", "96g", "bg-[var(--safe)]"],
                    ["Carbs", "182g", "bg-[var(--trackers)]"],
                    ["Fat", "52g", "bg-[var(--workouts)]"],
                  ].map(([label, value, color]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-line bg-surface-soft p-2.5 text-center"
                    >
                      <span
                        className={`mx-auto block size-2 rounded-full ${color}`}
                      />
                      <p className="mt-1.5 font-display text-sm font-extrabold text-ink">
                        {value}
                      </p>
                      <p className="text-[10px] text-ink-muted">{label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-2xl border border-safe-line bg-safe-soft p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      className="size-4 text-safe-ink"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-bold text-safe-ink">
                      Food check · Bowl of grapefruit salad
                    </p>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-safe-ink">
                    Caution — separate from your statin by 2 hours
                  </p>
                  <p className="mt-1 text-xs leading-5 text-safe-ink/85">
                    Matched against your saved medications and allergies.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-line bg-surface-soft p-3">
                    <Droplets
                      className="size-4 text-[var(--trackers)]"
                      aria-hidden="true"
                    />
                    <p className="mt-2 font-display text-lg font-extrabold text-ink">
                      1.75 L
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Hydration today
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-surface-soft p-3">
                    <UtensilsCrossed
                      className="size-4 text-[var(--nutrition)]"
                      aria-hidden="true"
                    />
                    <p className="mt-2 font-display text-lg font-extrabold text-ink">
                      1,640 kcal
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Logged meals
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="border-y border-line/80 bg-surface/55 py-14 sm:py-20"
        >
          <div className="px-safe mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
                Five focused tabs
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Everything you need in one calm home
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft sm:text-base">
                No cluttered dashboards. Each tab does one job well and fits
                comfortably on a phone, tablet or desktop.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(
                ({ icon: Icon, accent, eyebrow, title, description }) => (
                  <article
                    key={eyebrow}
                    data-accent={accent}
                    className="hero-edge rounded-card border border-line bg-surface p-5 shadow-soft"
                  >
                    <span className="grid size-11 place-items-center rounded-2xl bg-[var(--accent-soft)]">
                      <Icon
                        className="size-5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                    </span>
                    <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-ink)]">
                      {eyebrow}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-ink">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">
                      {description}
                    </p>
                  </article>
                ),
              )}
              <article
                data-accent="interactions"
                className="rounded-card border border-line bg-gradient-to-br from-[var(--accent-soft)] to-surface p-5 shadow-soft"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-surface/80">
                  <Pill
                    className="size-5 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                </span>
                <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-ink)]">
                  Pick your mode
                </p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-ink">
                  Tailored to how you use it
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink-soft">
                  Choose normal, medication-taking or supplement-taking mode
                  after login so checks highlight what matters most to you.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="px-safe mx-auto max-w-6xl py-14 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
                Safety first
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Built to be careful, never certain
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft sm:text-base">
                BiteWise is an informational companion. AI answers are
                conservative by design — when something is unclear it prefers
                caution over a confident guess, and deterministic allergy rules
                always run first.
              </p>

              <div className="mt-5 rounded-2xl border border-caution-line bg-caution-soft p-4">
                <p className="flex items-start gap-2 text-xs font-medium leading-5 text-caution-ink">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  AI-assisted informational guidance, not medical advice. Always
                  consult your doctor or pharmacist before changing medication
                  or diet, and read packaging labels directly.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="rounded-card border border-line bg-surface p-5 shadow-soft"
                >
                  <span className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 font-display text-base font-extrabold text-ink">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink-soft">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-safe mx-auto max-w-6xl pb-16 sm:pb-24">
          <div className="hero-edge relative overflow-hidden rounded-card border border-line bg-surface p-6 text-center shadow-lift sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full bg-[var(--brand-2)] opacity-20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-10 size-64 rounded-full bg-[var(--brand-3)] opacity-20 blur-3xl"
            />
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
              <Camera className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Ready to eat a little wiser?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-soft sm:text-base">
              Create an account with email or Google, pick your mode, and start
              logging today. Your 60-day session keeps you signed in on every
              device you install BiteWise on.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
              >
                Get started free
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className={buttonClasses("secondary", "lg", "w-full sm:w-auto")}
              >
                I already have an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80 bg-surface/55 py-8">
        <div className="px-safe mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <BrandMark />
          <p className="max-w-xl text-xs leading-5 text-ink-muted">
            BiteWise is an informational tool, not a medical device. AI-assisted
            guidance can be wrong — always check packaging and consult your
            doctor or pharmacist.
          </p>
        </div>
      </footer>
    </div>
  );
}
