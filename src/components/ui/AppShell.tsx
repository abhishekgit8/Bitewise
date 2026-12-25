import Link from "next/link";
import type { ReactNode } from "react";
import { Leaf } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LogoutButton } from "@/components/ui/LogoutButton";
import { BottomNav, SidebarNav } from "@/components/ui/NavLinks";
import { UserModeGate } from "@/components/profile/UserModeGate";
import { USER_MODE_META, type UserMode } from "@/lib/userMode";

type AppShellProps = {
  user: {
    name?: string | null;
    email?: string | null;
  };
  userMode: UserMode | null;
  children: ReactNode;
};

function Brand() {
  return (
    <Link
      href="/"
      className="group flex min-h-11 items-center gap-2.5 rounded-2xl"
      aria-label="BiteWise home"
    >
      <span className="brand-surface grid size-10 place-items-center rounded-2xl text-white shadow-glow transition motion-safe:group-hover:-rotate-6">
        <Leaf className="size-5" aria-hidden="true" />
      </span>
      <span className="font-display text-xl font-extrabold tracking-tight text-ink">
        Bite<span className="brand-text">Wise</span>
      </span>
    </Link>
  );
}

export function AppShell({ user, userMode, children }: AppShellProps) {
  const displayName = user.name?.trim() || user.email?.split("@")[0] || "there";
  const initial = displayName.charAt(0).toUpperCase();
  const modeMeta = userMode ? USER_MODE_META[userMode] : null;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-lift focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/55 p-4 backdrop-blur-xl lg:flex">
        <div className="px-1.5 py-2">
          <Brand />
        </div>

        <SidebarNav />

        <div className="mt-auto space-y-3 border-t border-line pt-4">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 rounded-2xl px-1 py-1 transition hover:bg-surface-muted"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 font-display text-sm font-extrabold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">
                {displayName}
              </span>
              {user.email ? (
                <span className="block truncate text-xs text-ink-muted">
                  {user.email}
                </span>
              ) : null}
            </span>
          </Link>
          {modeMeta ? (
            <p className="rounded-xl bg-brand-50 px-2.5 py-1.5 text-[11px] font-semibold text-brand-800 dark:bg-brand-900/35 dark:text-brand-200">
              {modeMeta.label}
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <LogoutButton />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="glass pt-safe sticky top-0 z-30 border-b border-line/80 lg:hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <Brand />
            <div className="flex items-center gap-1.5">
              <ThemeToggle />
              <Link
                href="/profile"
                aria-label="Open profile"
                aria-current={undefined}
                className="grid size-11 place-items-center rounded-2xl border border-line bg-surface/80 font-display text-sm font-extrabold text-brand-700 transition hover:bg-surface-muted active:scale-95 dark:text-brand-200"
              >
                {initial}
              </Link>
              <LogoutButton compact />
            </div>
          </div>
        </header>

        <main id="main" className="min-w-0 flex-1 px-4 pb-nav pt-6 lg:px-8 lg:pb-14">
          {children}
        </main>
      </div>

      <BottomNav />

      {userMode === null ? <UserModeGate /> : null}
    </div>
  );
}
