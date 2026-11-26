export function PageSkeleton({ title = "Loading" }: { title?: string }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6" role="status" aria-label={title}>
      <div className="h-3 w-24 animate-pulse rounded bg-signal/30" />
      <div className="mt-3 h-8 w-52 animate-pulse rounded-lg bg-paper" />
      <div className="mt-2 h-3 w-72 max-w-full animate-pulse rounded bg-paper" />
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="h-36 animate-pulse rounded-2xl border border-line bg-white" />
        ))}
      </div>
      <span className="sr-only">{title}…</span>
    </div>
  );
}
