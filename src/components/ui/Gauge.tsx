"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CircleSlash, Scale, Sparkles, type LucideIcon } from "lucide-react";
import { useCountUp } from "@/components/ui/useCountUp";

type Verdict = "GOOD" | "OKAY" | "POOR";

const BAND: Record<
  Verdict,
  { color: string; chip: string; label: string; note: string; Icon: LucideIcon }
> = {
  GOOD: {
    color: "var(--safe)",
    chip: "status-safe",
    label: "Great pick!",
    note: "A solid match for your profile.",
    Icon: Sparkles,
  },
  OKAY: {
    color: "var(--caution)",
    chip: "status-caution",
    label: "Think twice",
    note: "Fine now and then — mind the portion.",
    Icon: Scale,
  },
  POOR: {
    color: "var(--danger)",
    chip: "status-danger",
    label: "Skip this one",
    note: "It clashes with your profile.",
    Icon: CircleSlash,
  },
};

const CX = 90;
const CY = 96;
const RADIUS = 64;
const START_ANGLE = 135;
const SWEEP = 270;
const ARC_LENGTH = (SWEEP / 360) * 2 * Math.PI * RADIUS;

function pointAt(ratio: number) {
  const angle = ((START_ANGLE + SWEEP * ratio) * Math.PI) / 180;
  return {
    x: CX + RADIUS * Math.cos(angle),
    y: CY + RADIUS * Math.sin(angle),
  };
}

const START = pointAt(0);
const END = pointAt(1);
const ARC_PATH = `M ${START.x.toFixed(2)} ${START.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 1 1 ${END.x.toFixed(2)} ${END.y.toFixed(2)}`;

/**
 * Personalised risk gauge. The colour follows the verdict (emerald ≥70,
 * amber 40–69, rose <40), never the raw number, so a clamped score can't
 * disagree with the label. Always paired with words, never colour alone.
 */
export function Gauge({ score, verdict }: { score: number; verdict: Verdict }) {
  const reduceMotion = useReducedMotion() ?? false;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const ratio = clamped / 100;
  const band = BAND[verdict];
  const dot = pointAt(ratio);
  const textRef = useCountUp(clamped, reduceMotion);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        viewBox="0 0 180 150"
        className="w-52 sm:w-56"
        role="img"
        aria-label={`Personalised risk score ${clamped} out of 100. ${band.label} ${band.note}`}
      >
        <path
          d={ARC_PATH}
          fill="none"
          stroke="var(--line)"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <motion.path
          d={ARC_PATH}
          fill="none"
          stroke={band.color}
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={ARC_LENGTH}
          initial={{ strokeDashoffset: ARC_LENGTH }}
          animate={{ strokeDashoffset: ARC_LENGTH * (1 - ratio) }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 1, ease: [0.22, 1, 0.36, 1] }
          }
        />
        <motion.circle
          cx={dot.x}
          cy={dot.y}
          r="7"
          fill="var(--surface)"
          stroke={band.color}
          strokeWidth="4"
          initial={false}
          animate={{ opacity: ratio > 0.02 ? 1 : 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, delay: 0.35 }}
        />
        <text
          ref={textRef}
          x="90"
          y="80"
          textAnchor="middle"
          className="fill-ink text-[40px] font-extrabold"
        >
          0
        </text>
        <text
          x="90"
          y="100"
          textAnchor="middle"
          className="fill-ink-muted text-[11px] font-medium"
        >
          out of 100
        </text>
      </svg>

      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${band.chip}`}
      >
        <band.Icon className="size-3.5" aria-hidden="true" />
        {band.label}
      </span>
      <span className="max-w-[15rem] text-center text-[11px] leading-4 text-ink-muted">
        {band.note}
      </span>
    </div>
  );
}
