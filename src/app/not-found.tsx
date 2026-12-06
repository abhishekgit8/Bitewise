import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Compass className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-4 text-sm font-semibold text-brand-700">404</p>
        <h1 className="mt-1 text-xl font-semibold text-zinc-900">
          That page isn&apos;t on the menu
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          The link may be old, or the page moved. Everything you logged is still
          safe.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Back to today
        </Link>
      </div>
    </main>
  );
}
