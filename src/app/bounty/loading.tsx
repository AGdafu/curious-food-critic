// Streamed during navigation to /bounty (e.g. from BottomDock).
export default function BountyLoading() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="h-8 w-40 rounded bg-zinc-200" />
      <div className="bg-white rounded-2xl border border-zinc-200 p-4">
        <div className="h-11 w-full rounded-xl bg-amber-200/70" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-7 w-16 rounded-full bg-zinc-100" />
        ))}
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-2/3 bg-zinc-200 rounded" />
            <div className="h-5 w-14 bg-zinc-100 rounded-full" />
          </div>
          <div className="h-3 w-full bg-zinc-100 rounded" />
          <div className="flex gap-2">
            <div className="h-5 w-20 bg-amber-100 rounded-full" />
            <div className="h-5 w-16 bg-zinc-100 rounded-full" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-full bg-zinc-200" />
            <div className="h-3 w-24 bg-zinc-100 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
