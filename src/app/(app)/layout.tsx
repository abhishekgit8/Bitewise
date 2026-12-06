import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/ui/AppShell";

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

  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-lg bg-white px-4 py-2 text-sm font-medium text-brand-700 shadow focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <AppShell user={{ name: session.user.name, email: session.user.email }}>
        {children}
      </AppShell>
    </>
  );
}
