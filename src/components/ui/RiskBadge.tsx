import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

type RiskLevel = "SAFE" | "CAUTION" | "AVOID";
type Verdict = "GOOD" | "OKAY" | "POOR";

const RISK: Record<
  RiskLevel,
  { cls: string; word: string; Icon: LucideIcon }
> = {
  SAFE: { cls: "status-safe", word: "Safe", Icon: CheckCircle2 },
  CAUTION: { cls: "status-caution", word: "Caution", Icon: AlertTriangle },
  AVOID: { cls: "status-danger", word: "Avoid", Icon: ShieldAlert },
};

const VERDICT: Record<Verdict, { cls: string; word: string; Icon: LucideIcon }> =
  {
    GOOD: { cls: "status-safe", word: "Good choice", Icon: CheckCircle2 },
    OKAY: { cls: "status-caution", word: "Okay", Icon: AlertTriangle },
    POOR: { cls: "status-danger", word: "Poor fit", Icon: ShieldAlert },
  };

const BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide";

/** Risk badge: icon + word + colour, so status never relies on colour alone. */
export function RiskBadge({
  level,
  className = "",
}: {
  level: RiskLevel;
  className?: string;
}) {
  const { cls, word, Icon } = RISK[level];
  return (
    <span className={`${BASE} ${cls} ${className}`}>
      <Icon className="size-3.5" aria-hidden="true" />
      {word}
    </span>
  );
}

export function VerdictBadge({
  verdict,
  className = "",
}: {
  verdict: Verdict;
  className?: string;
}) {
  const { cls, word, Icon } = VERDICT[verdict];
  return (
    <span className={`${BASE} ${cls} ${className}`}>
      <Icon className="size-3.5" aria-hidden="true" />
      {word}
    </span>
  );
}
