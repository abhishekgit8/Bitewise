type BlockProps = { className?: string };

/** Shimmering placeholder block. */
export function Block({ className = "" }: BlockProps) {
  return (
    <div className={`skeleton rounded-xl ${className}`}>
      <span className="skeleton-sheen block" />
    </div>
  );
}

type PageSkeletonProps = {
  /** Number of placeholder cards below the header. */
  cards?: number;
  /** Use the wider dashboard column instead of the form column. */
  wide?: boolean;
};

/**
 * Route-level loading placeholder. Server-renderable so it can be dropped into
 * any `loading.tsx`; `aria-busy` plus a hidden status line tell assistive tech
 * that the page is still arriving.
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

      <div className="mb-6 flex items-center gap-3 rounded-card border border-line bg-surface/60 p-5">
        <Block className="size-12 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Block className="h-6 w-40" />
          <Block className="h-3.5 w-full max-w-sm" />
        </div>
      </div>

      <div className="space-y-4" aria-hidden="true">
        {Array.from({ length: cards }).map((_, index) => (
          <div
            key={index}
            className="rounded-card border border-line bg-surface/60 p-5"
          >
            <Block className="h-5 w-40" />
            <div className="mt-4 space-y-2.5">
              <Block className="h-3.5 w-full" />
              <Block className="h-3.5 w-5/6" />
              <Block className="h-3.5 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
