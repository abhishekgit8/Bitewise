"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";

export type AiSleepingReason = "rate_limit" | "quota" | "timeout" | "error";

const REASON_COPY: Record<AiSleepingReason, string> = {
  rate_limit:
    "You've reached the hourly AI limit (15 checks). It resets on its own — try again in a little while.",
  quota:
    "The free AI quota is used up for now. Everything else keeps working; AI checks resume when quota refills.",
  timeout:
    "The AI took too long to answer. Your request is safe — retry whenever you're ready.",
  error:
    "The AI hit a small snag. Nothing was lost, and the rest of BiteWise keeps working.",
};

/* Deterministic positions so server and client markup match. */
const STARS = [
  { top: "12%", left: "8%", size: 3, delay: "0s" },
  { top: "22%", left: "22%", size: 2, delay: "0.6s" },
  { top: "9%", left: "44%", size: 2.5, delay: "1.2s" },
  { top: "18%", left: "68%", size: 2, delay: "0.3s" },
  { top: "8%", left: "88%", size: 3, delay: "1.6s" },
  { top: "38%", left: "94%", size: 2, delay: "0.9s" },
  { top: "46%", left: "6%", size: 2.5, delay: "1.9s" },
  { top: "62%", left: "90%", size: 2, delay: "2.2s" },
  { top: "72%", left: "12%", size: 2, delay: "1.4s" },
  { top: "58%", left: "34%", size: 1.5, delay: "2.5s" },
];

type AiSleepingStateProps = {
  reason: AiSleepingReason;
  onRetry?: () => void;
  cooldownSeconds?: number;
  /** Extra content rendered below the card (e.g. raw product data). */
  children?: React.ReactNode;
};

/**
 * The one and only AI failure surface. Rendered whenever an AI call returns
 * `{ status: "sleeping" }`; it must never be replaced by a raw error or a
 * blank page.
 */
export function AiSleepingState({
  reason,
  onRetry,
  cooldownSeconds = 10,
  children,
}: AiSleepingStateProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const [cooldown, setCooldown] = useState(cooldownSeconds);
  const ready = cooldown <= 0;
  const progress = Math.max(0, Math.min(1, cooldown / cooldownSeconds));

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  return (
    <div>
      <section
        role="status"
        aria-live="polite"
        className="relative isolate overflow-hidden rounded-[2rem] border border-indigo-300/25 bg-gradient-to-br from-twilight-900 via-twilight-800 to-indigo-900 p-6 text-white shadow-lift sm:p-8"
      >
        {/* Aurora wash */}
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-fuchsia-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute -bottom-28 -right-10 size-80 rounded-full bg-emerald-400/20 blur-3xl [animation-delay:-6s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/3 top-1/3 size-56 rounded-full bg-indigo-400/25 blur-3xl"
        />

        {/* Twinkling stars */}
        {STARS.map((star, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="animate-twinkle pointer-events-none absolute rounded-full bg-indigo-100"
            style={{
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
              animationDelay: reduceMotion ? "0s" : star.delay,
            }}
          />
        ))}

        {/* Drifting clouds */}
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute bottom-6 left-0 h-10 w-40 rounded-full bg-white/[0.06] blur-md"
        />
        <div
          aria-hidden="true"
          className="animate-drift pointer-events-none absolute bottom-16 right-6 h-8 w-28 rounded-full bg-white/[0.05] blur-md [animation-delay:-9s]"
        />

        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
          <div className="shrink-0" aria-hidden="true">
            <svg viewBox="0 0 210 130" className="h-32 w-52">
              <defs>
                <radialGradient id="bw-moon-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#c7d2fe" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#c7d2fe" stopOpacity="0" />
                </radialGradient>
              </defs>

              <circle cx="168" cy="34" r="34" fill="url(#bw-moon-glow)" />
              <circle cx="168" cy="34" r="17" fill="#dbeafe" />
              <circle cx="176" cy="28" r="15" fill="#1e1b4b" />

              <g className={reduceMotion ? undefined : "animate-float"}>
                <ellipse cx="86" cy="96" rx="54" ry="24" fill="#eef2ff" />
                <circle cx="60" cy="84" r="23" fill="#eef2ff" />
                <circle cx="90" cy="76" r="27" fill="#eef2ff" />
                <circle cx="118" cy="86" r="20" fill="#eef2ff" />

                {/* closed, sleepy eyes */}
                <path
                  d="M56 88q7 6 14 0"
                  stroke="#4f46e5"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M102 88q7 6 14 0"
                  stroke="#4f46e5"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* blush */}
                <circle cx="48" cy="97" r="5" fill="#fda4af" opacity="0.55" />
                <circle cx="124" cy="97" r="5" fill="#fda4af" opacity="0.55" />
                {/* little smile */}
                <path
                  d="M80 101q8 5 16 0"
                  stroke="#6366f1"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>

              {[
                { x: 138, y: 66, size: 15, delay: 0 },
                { x: 152, y: 50, size: 20, delay: 0.55 },
                { x: 170, y: 34, size: 26, delay: 1.1 },
              ].map((z) => (
                <motion.text
                  key={z.x}
                  x={z.x}
                  y={z.y}
                  fill="#c7d2fe"
                  fontSize={z.size}
                  fontWeight="800"
                  initial={false}
                  animate={
                    reduceMotion
                      ? undefined
                      : { opacity: [0, 1, 1, 0], y: [4, -4, -16, -26] }
                  }
                  transition={{
                    duration: 3.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: z.delay,
                  }}
                >
                  Z
                </motion.text>
              ))}
            </svg>
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold sm:text-xl">
              Our AI chef is taking a quick power nap 🌙
            </h2>
            <p className="mt-1 text-sm font-medium text-indigo-100">
              Free-tier energy is recharging — your data is safe.
            </p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-indigo-100/90 sm:mx-0">
              {REASON_COPY[reason]}
            </p>

            {onRetry ? (
              <div className="mt-4 inline-flex flex-col items-stretch gap-2">
                <motion.button
                  type="button"
                  onClick={onRetry}
                  disabled={!ready}
                  whileTap={ready && !reduceMotion ? { scale: 0.96 } : undefined}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition ${
                    ready
                      ? "animate-pop bg-white text-twilight-900 shadow-lg hover:bg-indigo-50"
                      : "cursor-not-allowed bg-white/15 text-white/75"
                  }`}
                >
                  <RotateCcw
                    className={`size-4 ${ready ? "" : "animate-spin [animation-duration:2.4s]"}`}
                    aria-hidden="true"
                  />
                  {ready ? "Wake up & retry" : `Waking up in ${cooldown}s`}
                </motion.button>

                {!ready ? (
                  <div
                    className="h-1 overflow-hidden rounded-full bg-white/15"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-300 transition-[width] duration-1000 ease-linear"
                      style={{ width: `${progress * 100}%` }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}
