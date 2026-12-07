import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { TrackersClient } from "@/components/trackers/TrackersClient";
import { getTrackerSnapshot } from "@/lib/queries";

export default async function TrackersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const snapshot = await getTrackerSnapshot(session.user.id);

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="💧"
        accent="trackers"
        title="Trackers"
        description="Hydration, sleep and energy, and a weight trend over time."
      />
      <TrackersClient snapshot={snapshot} />
    </div>
  );
}
