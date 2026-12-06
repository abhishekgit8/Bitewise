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
    "The AI hit a small snag. Nothing was lost, and the rest of VitalPlate keeps working.",
};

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
  const reduceMotion = useReducedMotion();
  const [cooldown, setCooldown] = useState(cooldownSeconds);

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
        className="relative overflow-hidden rounded-3xl border border-indigo-300/30 bg-gradient-to-br from-twilight-800 via-twilight-700 to-indigo-900 p-6 text-white shadow-lg"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-indigo-400/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-12 size-56 rounded-full bg-emerald-400/20 blur-3xl"
        />

        <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:text-left">
          <div className="shrink-0" aria-hidden="true">
            <svg
              viewBox="0 0 200 120"
              className="h-28 w-44"
              role="presentation"
            >
              <circle cx="158" cy="26" r="16" fill="#c7d2fe" opacity="0.85" />
              <circle cx="150" cy="20" r="14" fill="#312e81" />
              <ellipse cx="82" cy="88" rx="52" ry="24" fill="#eef2ff" />
              <circle cx="58" cy="78" r="22" fill="#eef2ff" />
              <circle cx="86" cy="70" r="26" fill="#eef2ff" />
              <circle cx="112" cy="80" r="19" fill="#eef2ff" />
              <path
                d="M52 84q6 5 12 0"
                stroke="#4f46e5"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M96 82q6 5 12 0"
                stroke="#4f46e5"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M76 94q8 4 16 0"
                stroke="#6366f1"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <motion.text
                x="128"
                y="58"
                fill="#c7d2fe"
                fontSize="15"
                fontWeight="700"
                initial={false}
                animate={
                  reduceMotion
                    ? undefined
                    : { opacity: [0, 1, 1, 0], y: [4, -2, -10, -18] }
                }
                transition={{
                  duration: 3.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                z
              </motion.text>
              <motion.text
                x="142"
                y="44"
                fill="#a5b4fc"
                fontSize="20"
                fontWeight="700"
                initial={false}
                animate={
                  reduceMotion
                    ? undefined
                    : { opacity: [0, 1, 1, 0], y: [4, -4, -14, -24] }
                }
                transition={{
                  duration: 3.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.5,
                }}
              >
                z
              </motion.text>
              <motion.text
                x="160"
                y="30"
                fill="#818cf8"
                fontSize="26"
                fontWeight="700"
                initial={false}
                animate={
                  reduceMotion
                    ? undefined
                    : { opacity: [0, 1, 1, 0], y: [4, -6, -18, -30] }
                }
                transition={{
                  duration: 3.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 1,
                }}
              >
                Z
              </motion.text>
            </svg>
          </div>

          <div className="min-w-0">
            <h2 className="text-lg font-semibold">
              Our AI chef is taking a quick power nap 🌙
            </h2>
            <p className="mt-1 text-sm font-medium text-indigo-100">
              free-tier energy is recharging — your data is safe.
            </p>
            <p className="mt-3 text-sm leading-6 text-indigo-100/90">
              {REASON_COPY[reason]}
            </p>

            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                disabled={cooldown > 0}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/95 px-4 py-2 text-sm font-semibold text-twilight-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {cooldown > 0 ? `Wake up in ${cooldown}s` : "Wake up & retry"}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}
