type RingProps = {
  label: string;
  value: number;
  goal: number;
  unit: string;
  color: string;
};

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Accessible progress ring. Server-renderable (no hooks), used by the
 * dashboard and the nutrition tab.
 */
export function Ring({ label, value, goal, unit, color }: RingProps) {
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  const percent = goal > 0 ? Math.round((value / goal) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 80 80"
        className="size-20"
        role="img"
        aria-label={`${label}: ${Math.round(value)} of ${goal} ${unit}, ${percent}%`}
      >
        <circle
          cx="40"
          cy="40"
          r={RADIUS}
          fill="none"
          stroke="#e4e4e7"
          strokeWidth="8"
        />
        <circle
          cx="40"
          cy="40"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          transform="rotate(-90 40 40)"
        />
        <text
          x="40"
          y="37"
          textAnchor="middle"
          className="fill-zinc-900 text-[13px] font-semibold"
        >
          {Math.round(value)}
        </text>
        <text
          x="40"
          y="51"
          textAnchor="middle"
          className="fill-zinc-500 text-[8px]"
        >
          / {goal} {unit}
        </text>
      </svg>
      <span className="text-xs font-medium text-zinc-600">{label}</span>
    </div>
  );
}
