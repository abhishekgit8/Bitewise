import { redirect } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { auth } from "@/auth";
import { ProfileSettings } from "@/components/profile/ProfileSettings";
import { UserModePicker } from "@/components/profile/UserModePicker";
import { Card, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getProfile, getUserDetails } from "@/lib/queries";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [profile, user] = await Promise.all([
    getProfile(session.user.id),
    getUserDetails(session.user.id),
  ]);

  return (
    <div className="mx-auto w-full max-w-3xl py-8">
      <PageHeader
        emoji="👤"
        accent="interactions"
        title="Profile"
        description="Choose your user mode and keep your personal details and safety profile up to date."
      />

      <div className="space-y-5">
        <Card accent="interactions">
          <CardTitle
            icon={
              <span className="grid size-8 place-items-center rounded-xl bg-[var(--accent-soft)]">
                <SlidersHorizontal
                  className="size-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
              </span>
            }
          >
            User mode
          </CardTitle>
          <p className="mt-1 mb-4 text-sm leading-6 text-ink-soft">
            Your mode changes the hints and emphasis in food and barcode checks.
          </p>
          <UserModePicker initialMode={profile.userMode} />
        </Card>

        <ProfileSettings
          name={user.name ?? session.user.name ?? null}
          email={user.email ?? session.user.email ?? null}
          profile={profile}
        />
      </div>
    </div>
  );
}
