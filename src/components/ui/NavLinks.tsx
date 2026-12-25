"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  Dumbbell,
  Droplets,
  Home,
  Salad,
  ScanBarcode,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";

type Accent = "brand" | "nutrition" | "workouts" | "interactions" | "scanner" | "trackers";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  accent: Accent;
};

const tabs: NavItem[] = [
  { href: "/nutrition", label: "Nutrition", icon: Salad, accent: "nutrition" },
  { href: "/workouts", label: "Workouts", icon: Dumbbell, accent: "workouts" },
  {
    href: "/interactions",
    label: "Food check",
    icon: ShieldCheck,
    accent: "interactions",
  },
  { href: "/scanner", label: "Scanner", icon: ScanBarcode, accent: "scanner" },
  { href: "/trackers", label: "Trackers", icon: Droplets, accent: "trackers" },
];

const sidebarItems: NavItem[] = [
  { href: "/", label: "Today", icon: Home, accent: "brand" },
  ...tabs,
  { href: "/profile", label: "Profile", icon: UserRound, accent: "brand" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="mt-6">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        Your space
      </p>
      <ul className="space-y-1">
        {sidebarItems.map(({ href, label, icon: Icon, accent }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                data-accent={accent}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-semibold transition motion-safe:active:scale-[0.98] ${
                  active
                    ? "accent-pill shadow-soft"
                    : "text-ink-soft hover:bg-surface-muted hover:text-ink"
                }`}
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-xl transition ${
                    active
                      ? "bg-surface/80 shadow-sm"
                      : "bg-surface-muted group-hover:bg-surface"
                  }`}
                >
                  <Icon
                    className={`size-4 ${
                      active
                        ? "text-[var(--accent)]"
                        : "text-ink-muted group-hover:text-ink-soft"
                    }`}
                    strokeWidth={active ? 2.4 : 2}
                    aria-hidden="true"
                  />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <ul className="glass mx-auto grid max-w-md grid-cols-5 gap-0.5 rounded-[1.6rem] border border-line/80 p-1.5 shadow-lift">
        {tabs.map(({ href, label, icon: Icon, accent }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="relative">
              <Link
                href={href}
                data-accent={accent}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[1.1rem] px-0.5 py-1 text-[10px] font-semibold leading-none transition ${
                  active
                    ? "text-[var(--accent-ink)]"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    aria-hidden="true"
                    className="accent-pill absolute inset-0 rounded-[1.1rem]"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                  />
                ) : null}
                <Icon
                  className={`relative size-[22px] ${
                    active ? "text-[var(--accent)]" : ""
                  }`}
                  strokeWidth={active ? 2.4 : 2}
                  aria-hidden="true"
                />
                <span className="relative whitespace-nowrap">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
