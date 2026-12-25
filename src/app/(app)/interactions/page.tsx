import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { auth } from "@/auth";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { RiskBadge } from "@/components/ui/RiskBadge";
import { ProfileEditor } from "@/components/profile/ProfileEditor";
import { UserModeHint } from "@/components/profile/UserModeHint";
import { InteractionChecker } from "@/components/interactions/InteractionChecker";
import { getProfile, getRecentInteractions } from "@/lib/queries";

export default async function InteractionsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [profile, recent] = await Promise.all([
    getProfile(session.user.id),
    getRecentInteractions(session.user.id, 5),
  ]);

  const profileIncomplete =
    profile.medications.length === 0 &&
    profile.allergies.length === 0 &&
    profile.sensitivities.length === 0;

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="🛡️"
        accent="interactions"
        title="Food check"
        description="Check a food against your medications and allergies. Results prefer caution over certainty and always include a disclaimer."
      />

      <UserModeHint mode={profile.userMode} />

      <div className="space-y-5">
        <ProfileEditor profile={profile} />

        <InteractionChecker profileIncomplete={profileIncomplete} />

        <Card accent="interactions">
          <CardTitle
            icon={
              <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
                <History
                  className="size-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
              </span>
            }
          >
            Recent checks
          </CardTitle>
          {recent.length === 0 ? (
            <EmptyState
              emoji="🔎"
              title="No checks yet"
              description="Your food checks will show up here once you run one."
              className="mt-3"
            />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recent.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="min-w-0 truncate text-sm font-medium text-ink">
                    {entry.foodQuery}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {entry.riskLevel === "SAFE" ||
                    entry.riskLevel === "CAUTION" ||
                    entry.riskLevel === "AVOID" ? (
                      <RiskBadge level={entry.riskLevel} />
                    ) : (
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                        {entry.riskLevel}
                      </span>
                    )}
                    <span className="text-xs text-ink-muted">
                      {new Date(entry.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
