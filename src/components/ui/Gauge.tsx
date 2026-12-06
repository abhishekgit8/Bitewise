type Verdict = "GOOD" | "OKAY" | "POOR";

const VERDICT_STYLE: Record<
  Verdict,
  { stroke: string; text: string; chip: string; label: string }
> = {
  GOOD: {
    stroke: "#10b981",
    text: "text-emerald-700",
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    label: "Good choice",
  },
  OKAY: {
    stroke: "#f59e0b",
    text: "text-amber-700",
    chip: "bg-amber-50 text-amber-800 ring-amber-600/20",
    label: "Okay, in moderation",
  },
  POOR: {
    stroke: "#e11d48",
    text: "text-rose-700",
    chip: "bg-rose-50 text-rose-700 ring-rose-600/20",
    label: "Poor fit",
  },
};

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Personalised risk gauge. `score` is 0–100 where higher is better; the colour
 * follows the verdict (emerald ≥70, amber 40–69, rose <40), not the raw number,
 * so a server-side clamped score can never disagree with the label.
 */
export function Gauge({ score, verdict }: { score: number; verdict: Verdict }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const ratio = clamped / 100;
  const style = VERDICT_STYLE[verdict];

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        viewBox="0 0 140 140"
        className="size-36"
        role="img"
        aria-label={`Personalised risk score ${clamped} out of 100. ${style.label}.`}
      >
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke="#e4e4e7"
          strokeWidth="12"
        />
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke={style.stroke}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          transform="rotate(-90 70 70)"
        />
        <text
          x="70"
          y="68"
          textAnchor="middle"
          className="fill-zinc-900 text-[34px] font-bold"
        >
          {clamped}
        </text>
        <text
          x="70"
          y="88"
          textAnchor="middle"
          className="fill-zinc-500 text-[11px]"
        >
          / 100
        </text>
      </svg>
      <span
        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${style.chip}`}
      >
        {style.label}
      </span>
    </div>
  );
}
