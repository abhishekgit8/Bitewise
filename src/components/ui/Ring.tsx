"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Confetti } from "@/components/ui/Confetti";
import { useCountUp } from "@/components/ui/useCountUp";

type RingProps = {
  label: string;
  value: number;
  goal: number;
  unit: string;
  /** Any CSS colour, e.g. `var(--nutrition)`. */
  color: string;
  /** Fire the once-per-day celebration when the goal is hit. */
  celebrate?: boolean;
};

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function useDailyCelebration(label: string, reached: boolean, enabled: boolean) {
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    if (!reached || !enabled) return;

    try {
      const day = new Date().toISOString().slice(0, 10);
      const key = `bitewise:goal:${label}:${day}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }

    // Deferred so the effect never triggers a synchronous re-render.
    const show = setTimeout(() => setBurst(true), 80);
    const hide = setTimeout(() => setBurst(false), 1600);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [reached, enabled, label]);

  return burst;
}

/**
 * Animated macro ring: the arc sweeps in, the number counts up, and hitting
 * the goal triggers one small confetti burst per day.
 */
export function Ring({
  label,
  value,
  goal,
  unit,
  color,
  celebrate = false,
}: RingProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  const percent = goal > 0 ? Math.round((value / goal) * 100) : 0;
  const reached = goal > 0 && value >= goal;
  const textRef = useCountUp(value, reduceMotion);
  const burst = useDailyCelebration(label, reached, celebrate && !reduceMotion);

  return (
    <div className="relative flex flex-col items-center gap-1.5">
      {burst ? <Confetti /> : null}
      <svg
        viewBox="0 0 96 96"
        className="size-20 sm:size-[88px]"
        role="img"
        aria-label={`${label}: ${Math.round(value)} of ${goal} ${unit}, ${percent}%`}
      >
        <circle
          cx="48"
          cy="48"
          r={RADIUS}
          fill="none"
          stroke="var(--line)"
          strokeWidth="8"
        />
        <motion.circle
          cx="48"
          cy="48"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          transform="rotate(-90 48 48)"
          initial={{ strokeDashoffset: CIRCUMFERENCE }}
          animate={{ strokeDashoffset: CIRCUMFERENCE * (1 - ratio) }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 0.9, ease: [0.22, 1, 0.36, 1] }
          }
        />
        <text
          ref={textRef}
          x="48"
          y="47"
          textAnchor="middle"
          className="fill-ink text-[15px] font-bold"
        >
          0
        </text>
        <text
          x="48"
          y="60"
          textAnchor="middle"
          className="fill-ink-muted text-[8px]"
        >
          / {goal} {unit}
        </text>
      </svg>
      <span className="flex items-center gap-1 text-xs font-semibold text-ink-soft">
        {label}
        {reached ? (
          <span className="text-[10px] font-bold text-[var(--safe-ink)]">
            ✓
          </span>
        ) : null}
      </span>
      {reached ? (
        <span className="animate-pop rounded-full bg-safe-soft px-2 py-0.5 text-[10px] font-bold text-safe-ink">
          Goal!
        </span>
      ) : null}
    </div>
  );
}
