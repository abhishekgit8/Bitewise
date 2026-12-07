import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { WorkoutsClient } from "@/components/workouts/WorkoutsClient";
import { getWorkoutSnapshot } from "@/lib/queries";

export default async function WorkoutsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const snapshot = await getWorkoutSnapshot(session.user.id);

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="💪"
        accent="workouts"
        title="Workouts"
        description="A fast bodyweight logger with personal records and a 30-day volume trend."
      />
      <WorkoutsClient snapshot={snapshot} />
    </div>
  );
}
