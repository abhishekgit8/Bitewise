import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { BarcodeScanner } from "@/components/scanner/BarcodeScanner";
import { getProfile, getRecentScans } from "@/lib/queries";

const VERDICT_BADGE: Record<string, string> = {
  GOOD: "bg-emerald-50 text-emerald-700",
  OKAY: "bg-amber-50 text-amber-800",
  POOR: "bg-rose-50 text-rose-700",
};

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
        title="Scanner"
        description="Scan a grocery barcode for a personalised risk score, pros, cons and allergy alerts."
      />

      <div className="space-y-6">
        <BarcodeScanner profileIncomplete={profileIncomplete} />

        <Card>
          <h2 className="font-semibold text-zinc-900">Recent scans</h2>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">
              Products you scan will show up here.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100">
              {recent.map((scan) => (
                <li
                  key={scan.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm text-zinc-800">
                      {scan.productName ?? `Barcode ${scan.barcode}`}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-500">
                      {scan.barcode}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    {scan.riskScore !== null ? (
                      <span className="text-sm font-semibold text-zinc-700">
                        {scan.riskScore}
                      </span>
                    ) : null}
                    {scan.verdict ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          VERDICT_BADGE[scan.verdict] ??
                          "bg-zinc-100 text-zinc-600"
                        }`}
                      >
                        {scan.verdict}
                      </span>
                    ) : null}
                    <span className="text-xs text-zinc-500">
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
