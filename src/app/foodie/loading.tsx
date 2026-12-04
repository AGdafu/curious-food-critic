// Streamed during route transitions to /foodie. Shown when navigating from a
// different route (e.g. /me → /foodie). For in-page searchParams nav driven by
// startTransition in SortTabs/CategoryChips, React keeps the prior UI mounted
// instead of falling back here — the chip's own pending opacity covers that.
export default function FoodieLoading() {
  return (
    <div className="flex flex-col gap-3 animate-pulse">
      <div className="flex items-center justify-between mb-1">
        <div className="h-8 w-40 rounded bg-zinc-200" />
        <div className="h-8 w-20 rounded-full bg-amber-200" />
      </div>
      <div className="flex gap-2 py-1.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-9 w-20 rounded-full bg-zinc-100" />
        ))}
      </div>
      <div className="flex gap-2 py-1.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 w-24 rounded-full bg-zinc-100" />
        ))}
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3"
        >
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-zinc-200" />
            <div className="h-3 w-20 bg-zinc-200 rounded" />
          </div>
          <div className="h-5 w-2/3 bg-zinc-200 rounded" />
          <div className="h-3 w-full bg-zinc-100 rounded" />
          <div className="h-3 w-5/6 bg-zinc-100 rounded" />
        </div>
      ))}
    </div>
  );
}
