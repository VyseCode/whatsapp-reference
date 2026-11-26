export function ChatWorkspaceSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-112px)] min-h-[520px] lg:h-[calc(100dvh-1px)]" role="status" aria-label="Loading conversations">
      <div className="hidden w-[330px] shrink-0 border-r border-line bg-white p-4 md:block">
        <div className="h-7 w-28 animate-pulse rounded-lg bg-paper" />
        <div className="mt-4 h-10 w-full animate-pulse rounded-xl bg-paper" />
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="mt-4 flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-full bg-paper" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-2/3 animate-pulse rounded bg-paper" />
              <div className="h-2.5 w-5/6 animate-pulse rounded bg-paper" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col bg-paper">
        <div className="h-16 animate-pulse border-b border-line bg-white" />
        <div className="flex flex-1 flex-col justify-end gap-3 p-6">
          <div className="h-12 w-2/3 animate-pulse self-end rounded-2xl bg-white" />
          <div className="h-12 w-1/2 animate-pulse rounded-2xl bg-white" />
          <div className="h-12 w-3/5 animate-pulse self-end rounded-2xl bg-white" />
        </div>
      </div>
      <span className="sr-only">Loading conversations…</span>
    </div>
  );
}
