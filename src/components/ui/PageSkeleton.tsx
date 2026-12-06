type PageSkeletonProps = {
  /** Number of placeholder cards below the header. */
  cards?: number;
  /** Use the wider dashboard column instead of the form column. */
  wide?: boolean;
};

/**
 * Route-level loading placeholder.
 *
 * Server-rendered (no hooks) so it can be dropped into any `loading.tsx`.
 * `aria-busy` + a visually hidden status message tell assistive tech that the
 * page is still arriving; the pulse animation is disabled automatically by the
 * global `prefers-reduced-motion` rule.
 */
export function PageSkeleton({ cards = 3, wide = false }: PageSkeletonProps) {
  return (
    <div
      className={`mx-auto w-full py-8 ${wide ? "max-w-5xl" : "max-w-3xl"}`}
      aria-busy="true"
    >
      <p role="status" className="sr-only">
        Loading your page…
      </p>

      <div className="mb-6 space-y-3" aria-hidden="true">
        <div className="h-8 w-8 animate-pulse rounded-xl bg-zinc-200" />
        <div className="h-7 w-44 animate-pulse rounded-lg bg-zinc-200" />
        <div className="h-4 w-full max-w-md animate-pulse rounded bg-zinc-200" />
      </div>

      <div className="space-y-4" aria-hidden="true">
        {Array.from({ length: cards }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
          >
            <div className="h-5 w-40 animate-pulse rounded bg-zinc-200" />
            <div className="mt-4 space-y-2.5">
              <div className="h-3.5 w-full animate-pulse rounded bg-zinc-100" />
              <div className="h-3.5 w-5/6 animate-pulse rounded bg-zinc-100" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-zinc-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
