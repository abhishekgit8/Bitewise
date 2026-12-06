type ProgressBarProps = {
  label: string;
  value: number;
  goal: number;
  unit: string;
  colorClassName?: string;
};

export function ProgressBar({
  label,
  value,
  goal,
  unit,
  colorClassName = "bg-brand-500",
}: ProgressBarProps) {
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  const percent = goal > 0 ? Math.round((value / goal) * 100) : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-zinc-700">{label}</span>
        <span className="text-zinc-500">
          {Math.round(value)} / {goal} {unit}
        </span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-200"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(value, goal)}
        aria-valuetext={`${Math.round(value)} of ${goal} ${unit} (${percent}%)`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${colorClassName}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}
