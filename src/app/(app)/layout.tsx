import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/ui/AppShell";
import { ToastProvider } from "@/components/ui/Toast";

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
        className="sr-only rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-lift focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <ToastProvider>
        <AppShell user={{ name: session.user.name, email: session.user.email }}>
          {children}
        </AppShell>
      </ToastProvider>
    </>
  );
}
