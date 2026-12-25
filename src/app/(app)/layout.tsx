import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/ui/AppShell";
import { ToastProvider } from "@/components/ui/Toast";
import { getUserDetails, getUserMode } from "@/lib/queries";

/**
 * The authenticated app shell. Middleware already keeps requests without a
 * session cookie out; this validates the session against the database (and
 * rolls its expiry) before rendering anything.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const [userMode, details] = await Promise.all([
    getUserMode(session.user.id),
    getUserDetails(session.user.id),
  ]);

  return (
    <ToastProvider>
      <AppShell
        user={{
          name: details.name ?? session.user.name ?? null,
          email: details.email ?? session.user.email ?? null,
        }}
        userMode={userMode}
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
