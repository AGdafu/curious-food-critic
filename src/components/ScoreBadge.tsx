import { RATING_LEVELS } from "@/lib/ratings";

// Big, glanceable overall score. The 4 dimensions average to a 1–5 number; we
// show it large with the matching level word + color so you can tell at a glance
// whether a place is good or bad without reading each dimension.
type Size = "md" | "lg";

const SIZES: Record<Size, { box: string; num: string; label: string }> = {
  // On a feed card.
  md: { box: "px-3 py-1.5 min-w-16", num: "text-3xl", label: "text-[10px]" },
  // On a restaurant's header.
  lg: { box: "px-4 py-2 min-w-20", num: "text-4xl", label: "text-xs" },
};

export function ScoreBadge({
  score,
  size = "md",
}: {
  /** Average of the four 1–5 dimensions. */
  score: number | null | undefined;
  size?: Size;
}) {
  if (score == null || !Number.isFinite(score) || score <= 0) return null;
  const rounded = Math.max(1, Math.min(5, Math.round(score))) as 1 | 2 | 3 | 4 | 5;
  const lvl =
    RATING_LEVELS.find((l) => l.value === rounded) ?? RATING_LEVELS[2];
  const s = SIZES[size];
  return (
    <div
      className={`flex-shrink-0 flex flex-col items-center justify-center rounded-2xl leading-none shadow-sm ${lvl.color} ${s.box}`}
      title={`综合 ${score.toFixed(1)} 分 · ${lvl.label}`}
    >
      <span className={`font-black tracking-tight ${s.num}`}>
        {score.toFixed(1)}
      </span>
      <span className={`mt-1 font-medium opacity-95 ${s.label}`}>
        {lvl.emoji} {lvl.label}
      </span>
    </div>
  );
}
