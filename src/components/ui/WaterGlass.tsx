"use client";

import { motion, useReducedMotion } from "framer-motion";

const GLASS_PATH =
  "M12 8 H52 L48.5 70 A6 6 0 0 1 42.5 76 H21.5 A6 6 0 0 1 15.5 70 Z";
const TOP = 8;
const BOTTOM = 76;

/** A water glass that fills as the day's intake grows. */
export function WaterGlass({
  value,
  goal,
  className = "",
}: {
  value: number;
  goal: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const ratio = goal > 0 ? Math.max(0, Math.min(1, value / goal)) : 0;
  const height = (BOTTOM - TOP) * ratio;
  const y = BOTTOM - height;

  return (
    <svg
      viewBox="0 0 64 88"
      role="img"
      aria-label={`Hydration: ${value} of ${goal} millilitres, ${Math.round(ratio * 100)}%`}
      className={`h-24 w-[68px] ${className}`}
    >
      <defs>
        <clipPath id="bw-glass-clip">
          <path d={GLASS_PATH} />
        </clipPath>
        <linearGradient id="bw-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--trackers-2)" />
          <stop offset="100%" stopColor="var(--trackers)" />
        </linearGradient>
      </defs>

      <path d={GLASS_PATH} fill="var(--surface)" opacity="0.6" />

      <g clipPath="url(#bw-glass-clip)">
        <motion.rect
          x="0"
          width="64"
          fill="url(#bw-water)"
          initial={false}
          animate={{ y, height: Math.max(height, ratio > 0 ? 3 : 0) }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 120, damping: 18 }
          }
        />
        {ratio > 0 ? (
          <>
            <motion.circle
              cx="24"
              cy={y + 8}
              r="2"
              fill="white"
              opacity="0.5"
              animate={reduceMotion ? undefined : { cy: [y + 8, y + 20, y + 8] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.circle
              cx="40"
              cy={y + 14}
              r="1.5"
              fill="white"
              opacity="0.45"
              animate={reduceMotion ? undefined : { cy: [y + 14, y + 28, y + 14] }}
              transition={{
                duration: 4.2,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.6,
              }}
            />
          </>
        ) : null}
      </g>

      <path
        d={GLASS_PATH}
        fill="none"
        stroke="var(--line-strong)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* highlight */}
      <path
        d="M19 14 L17 62"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}
