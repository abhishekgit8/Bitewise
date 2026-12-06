import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProfileEditor } from "@/components/profile/ProfileEditor";
import { InteractionChecker } from "@/components/interactions/InteractionChecker";
import { getProfile, getRecentInteractions } from "@/lib/queries";

const RISK_BADGE: Record<string, string> = {
  SAFE: "bg-emerald-50 text-emerald-700",
  CAUTION: "bg-amber-50 text-amber-800",
  AVOID: "bg-rose-50 text-rose-700",
};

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
        title="Food check"
        description="Check a food against your medications and allergies. Results prefer caution over certainty and always include a disclaimer."
      />

      <div className="space-y-6">
        <ProfileEditor profile={profile} />

        <InteractionChecker profileIncomplete={profileIncomplete} />

        <Card>
          <h2 className="font-semibold text-zinc-900">Recent checks</h2>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">
              Your food checks will show up here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100">
              {recent.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <span className="min-w-0 truncate text-sm text-zinc-800">
                    {entry.foodQuery}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        RISK_BADGE[entry.riskLevel] ?? "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {entry.riskLevel}
                    </span>
                    <span className="text-xs text-zinc-500">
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
