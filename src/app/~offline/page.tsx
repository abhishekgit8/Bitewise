export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <div className="hero-edge rounded-card border border-line bg-surface p-6 text-center shadow-soft">
        <p className="animate-float text-5xl" aria-hidden="true">
          📡
        </p>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">
          You&apos;re offline
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          BiteWise needs a connection for anything new. Pages you already visited
          still work, and nothing you typed is lost.
        </p>
        <p className="mt-4 rounded-2xl bg-surface-muted px-4 py-2.5 text-xs font-medium text-ink-muted">
          Reconnect and pull down to try again.
        </p>
      </div>
    </main>
  );
}
