/** Quiet loading placeholders that match the real layout, so nothing jumps when content arrives. */
export function GridSkeleton({ count = 8, title = true }: { count?: number; title?: boolean }) {
  return (
    <div className="wrap top-pad pb-8" role="status" aria-label="Loading">
      {title && <div className="skeleton h-10 w-48 md:h-12 md:w-72" />}
      <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <div className="skeleton aspect-square w-full" />
            <div className="skeleton mt-3.5 h-4 w-3/4" />
            <div className="skeleton mt-2 h-3.5 w-1/3" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="pt-[calc(var(--bar-h)+var(--ann-h))] lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" role="status" aria-label="Loading">
      <div className="skeleton aspect-square w-full lg:aspect-[4/5]" />
      <div className="px-[var(--pad)] py-10 lg:px-14 lg:py-20 xl:px-24">
        <div className="skeleton h-9 w-3/4" />
        <div className="skeleton mt-4 h-5 w-1/3" />
        <div className="skeleton mt-8 h-8 w-24" />
        <div className="skeleton mt-10 h-12 w-full rounded-full" />
      </div>
    </div>
  );
}
