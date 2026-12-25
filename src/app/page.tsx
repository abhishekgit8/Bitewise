import { auth } from "@/auth";
import { DashboardHome } from "@/components/dashboard/DashboardHome";
import { LandingPage } from "@/components/landing/LandingPage";
import { AppShell } from "@/components/ui/AppShell";
import { ToastProvider } from "@/components/ui/Toast";
import { getDashboardSnapshot, getUserDetails } from "@/lib/queries";

export default async function RootPage() {
  const session = await auth();

  if (!session?.user) {
    return <LandingPage />;
  }

  const [snapshot, details] = await Promise.all([
    getDashboardSnapshot(session.user.id),
    getUserDetails(session.user.id),
  ]);

  const user = {
    name: details.name ?? session.user.name ?? null,
    email: details.email ?? session.user.email ?? null,
  };
  const firstName = user.name?.trim().split(/\s+/)[0];

  return (
    <ToastProvider>
      <AppShell user={user} userMode={snapshot.userMode}>
        <DashboardHome snapshot={snapshot} firstName={firstName} />
      </AppShell>
    </ToastProvider>
  );
}
