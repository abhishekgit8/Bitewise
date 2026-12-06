import Link from "next/link";
import type { ReactNode } from "react";
import { Leaf, LogOut } from "lucide-react";
import { signOut } from "@/auth";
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
        className={`inline-flex items-center gap-2 rounded-xl text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
          compact ? "p-2" : "w-full px-3 py-2"
        }`}
      >
        <LogOut className="size-4" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>Sign out</span>
      </button>
    </form>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white">
        <Leaf className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-semibold tracking-tight text-zinc-900">
        VitalPlate
      </span>
    </Link>
  );
}

export function AppShell({ user, children }: AppShellProps) {
  const displayName =
    user.name?.trim() || user.email?.split("@")[0] || "there";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-zinc-200 bg-white p-4 lg:flex lg:h-dvh lg:flex-col lg:sticky lg:top-0">
        <div className="px-1 py-2">
          <Brand />
        </div>
        <SidebarNav />
        <div className="mt-auto space-y-3 border-t border-zinc-200 pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-medium text-zinc-900">
              {displayName}
            </p>
            {user.email ? (
              <p className="truncate text-xs text-zinc-500">{user.email}</p>
            ) : null}
          </div>
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="pt-safe sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Brand />
            <SignOutButton compact />
          </div>
        </header>

        <main id="main" className="flex-1 px-4 pb-28 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
