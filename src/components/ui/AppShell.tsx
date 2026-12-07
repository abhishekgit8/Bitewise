import Link from "next/link";
import type { ReactNode } from "react";
import { Leaf, LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BottomNav, SidebarNav } from "@/components/ui/NavLinks";

type AppShellProps = {
  user: {
    name?: string | null;
    email?: string | null;
  };
  children: ReactNode;
};

function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button
        type="submit"
        className={`inline-flex items-center gap-2 rounded-2xl font-semibold text-ink-soft transition hover:bg-surface-muted hover:text-ink active:scale-95 ${
          compact
            ? "size-11 justify-center border border-line bg-surface/80"
            : "w-full px-3 py-2 text-sm"
        }`}
      >
        <LogOut className="size-[18px]" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>Sign out</span>
      </button>
    </form>
  );
}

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

export function AppShell({ user, children }: AppShellProps) {
  const displayName = user.name?.trim() || user.email?.split("@")[0] || "there";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/55 p-4 backdrop-blur-xl lg:flex">
        <div className="px-1.5 py-2">
          <Brand />
        </div>

        <SidebarNav />

        <div className="mt-auto space-y-3 border-t border-line pt-4">
          <div className="flex items-center gap-2.5 px-1">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 font-display text-sm font-extrabold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {displayName}
              </p>
              {user.email ? (
                <p className="truncate text-xs text-ink-muted">{user.email}</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <SignOutButton />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="glass pt-safe sticky top-0 z-30 border-b border-line/80 lg:hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <Brand />
            <div className="flex items-center gap-1.5">
              <ThemeToggle />
              <SignOutButton compact />
            </div>
          </div>
        </header>

        <main id="main" className="flex-1 px-4 pb-nav pt-6 lg:px-8 lg:pb-14">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
