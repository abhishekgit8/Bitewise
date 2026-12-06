export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 pt-safe pb-safe">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <p className="text-4xl" aria-hidden="true">
          📡
        </p>
        <h1 className="mt-3 text-xl font-semibold">You&apos;re offline</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          VitalPlate needs a connection for anything new. Pages you already
          visited still work, and nothing you typed is lost.
        </p>
        <p className="mt-4 text-xs text-zinc-500">
          Reconnect and pull down to try again.
        </p>
      </div>
    </main>
  );
}
