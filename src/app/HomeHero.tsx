import type { SiteStats } from "@/lib/queries";

function Stat({
  emoji,
  value,
  label,
}: {
  emoji: string;
  value: number;
  label: string;
}) {
  return (
    <div className="flex-1 min-w-0 bg-white/85 backdrop-blur rounded-xl border border-white/60 dark:border-white/10 px-3 py-2.5 text-center shadow-sm">
      <div className="text-lg font-bold leading-none tabular-nums">
        {emoji} {value}
      </div>
      <div className="text-[11px] text-zinc-500 mt-1 whitespace-nowrap">{label}</div>
    </div>
  );
}

export function HomeHero({ stats }: { stats: SiteStats }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl px-5 py-6 sm:px-7 sm:py-8 border border-amber-100 dark:border-amber-900/40 bg-gradient-to-br from-amber-50 via-rose-50 to-fuchsia-50 dark:from-amber-950/40 dark:via-rose-950/30 dark:to-fuchsia-950/30 shadow-sm">
        {/* soft decorative glow blobs — kept faint so the hero reads calm */}
        <div className="pointer-events-none absolute -top-10 -right-8 h-40 w-40 rounded-full bg-amber-200/30 dark:bg-amber-500/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-6 h-40 w-40 rounded-full bg-fuchsia-200/30 dark:bg-fuchsia-500/10 blur-2xl" />
        <h1 className="relative text-2xl sm:text-3xl font-black tracking-tight text-zinc-800">
          好奇测评所 <span className="text-rose-400">🔍</span>
        </h1>
        <p className="relative mt-1.5 text-sm sm:text-base text-zinc-600">
          真实测评
        </p>
      </div>
      <div className="flex gap-2">
        <Stat emoji="📝" value={stats.totalReviews} label="总测评" />
        <Stat emoji="✨" value={stats.weekNew} label="本周新增" />
        <Stat emoji="💀" value={stats.crashSites} label="翻车现场" />
        <Stat emoji="🍳" value={stats.authors} label="测评人" />
      </div>
    </section>
  );
}
