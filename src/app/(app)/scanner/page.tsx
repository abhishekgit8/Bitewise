import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { auth } from "@/auth";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { VerdictBadge } from "@/components/ui/RiskBadge";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { UserModeHint } from "@/components/profile/UserModeHint";
import { getProfile, getRecentScans } from "@/lib/queries";

export default async function ScannerPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [profile, recent] = await Promise.all([
    getProfile(session.user.id),
    getRecentScans(session.user.id, 5),
  ]);

  const profileIncomplete =
    profile.medications.length === 0 &&
    profile.allergies.length === 0 &&
    profile.sensitivities.length === 0;

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="📷"
        accent="scanner"
        title="Scanner"
        description="Scan a grocery barcode for a personalised risk score, pros, cons and allergy alerts."
      />

      <UserModeHint mode={profile.userMode} />

      <div className="space-y-5">
        <BarcodeScanner profileIncomplete={profileIncomplete} />

        <Card accent="scanner">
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
            Recent scans
          </CardTitle>
          {recent.length === 0 ? (
            <EmptyState
              emoji="🛒"
              title="No scans yet"
              description="Products you scan will show up here."
              className="mt-3"
            />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recent.map((scan) => (
                <li
                  key={scan.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {scan.productName ?? `Barcode ${scan.barcode}`}
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      {scan.barcode}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    {scan.riskScore !== null ? (
                      <span className="text-sm font-bold text-ink-soft">
                        {scan.riskScore}
                      </span>
                    ) : null}
                    {scan.verdict === "GOOD" ||
                    scan.verdict === "OKAY" ||
                    scan.verdict === "POOR" ? (
                      <VerdictBadge verdict={scan.verdict} />
                    ) : null}
                    <span className="text-xs text-ink-muted">
                      {new Date(scan.createdAt).toLocaleDateString(undefined, {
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
