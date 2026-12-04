// Streamed during navigation to /bounty/[id].
export default function BountyDetailLoading() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="h-6 w-2/3 bg-zinc-200 rounded" />
          <div className="h-5 w-16 bg-zinc-100 rounded-full" />
        </div>
        <div className="h-3 w-full bg-zinc-100 rounded" />
        <div className="h-3 w-4/5 bg-zinc-100 rounded" />
        <div className="flex gap-2">
          <div className="h-5 w-20 bg-amber-100 rounded-full" />
          <div className="h-5 w-16 bg-zinc-100 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-zinc-200" />
          <div className="h-3 w-28 bg-zinc-100 rounded" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3">
        <div className="h-4 w-32 bg-zinc-200 rounded" />
        <div className="h-9 w-full bg-zinc-100 rounded-lg" />
        <div className="h-16 w-full bg-zinc-100 rounded-lg" />
      </div>
      {Array.from({ length: 2 }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-xl border border-zinc-200 p-3 flex flex-col gap-2"
        >
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-full bg-zinc-200" />
            <div className="h-3 w-20 bg-zinc-100 rounded" />
          </div>
          <div className="h-3 w-full bg-zinc-100 rounded" />
          <div className="h-3 w-4/5 bg-zinc-100 rounded" />
        </div>
      ))}
    </div>
  );
}
