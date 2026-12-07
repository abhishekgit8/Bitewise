import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { NutritionClient } from "@/components/nutrition/NutritionClient";
import { getNutritionSnapshot } from "@/lib/queries";

export default async function NutritionPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const snapshot = await getNutritionSnapshot(session.user.id);

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="🥗"
        accent="nutrition"
        title="Nutrition"
        description="Daily calorie and macro rings, recurring meal templates and a supplement checklist with streaks."
      />
      <NutritionClient snapshot={snapshot} />
    </div>
  );
}
