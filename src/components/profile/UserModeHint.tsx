import { ShieldCheck } from "lucide-react";
import { USER_MODE_META, type UserMode } from "@/lib/userMode";

/** Compact reminder of how the selected user mode shapes AI check hints. */
export function UserModeHint({ mode }: { mode: UserMode | null }) {
  if (!mode) return null;
  const meta = USER_MODE_META[mode];
  return (
    <p className="mb-5 flex items-start gap-2 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs leading-5 text-brand-800 dark:border-brand-800 dark:bg-brand-900/25 dark:text-brand-200">
      <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <strong>{meta.label}:</strong> {meta.checkHint}
      </span>
    </p>
  );
}
