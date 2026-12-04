import Link from "next/link";
import { CATEGORY_KEYS, type CategoryKey, categoryMeta } from "@/lib/categories";
import { CategoryChips } from "../CategoryChips";
import { getLeaderboards, type RankedRestaurant } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ cat?: string }> };

function medal(i: number): string {
  return i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`;
}

function Row({
  r,
  index,
  metric,
}: {
  r: RankedRestaurant;
  index: number;
  metric: React.ReactNode;
}) {
  const c = categoryMeta(r.category);
  return (
    <Link
      href={`/r/${encodeURIComponent(r.name)}?cat=${r.category}`}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-50 transition"
    >
      <span
        className={`w-7 text-center flex-shrink-0 ${
          index < 3 ? "text-xl" : "text-sm font-bold text-zinc-400 tabular-nums"
        }`}
      >
        {medal(index)}
      </span>
      <span
        className={`text-xs px-1.5 py-0.5 rounded-md border flex-shrink-0 ${c.softBg} ${c.softText} ${c.softBorder}`}
      >
        {c.emoji}
      </span>
      <span className="flex-1 min-w-0 truncate font-medium text-zinc-800">
        {r.name}
      </span>
      <span className="flex-shrink-0 text-right">{metric}</span>
    </Link>
  );
}

function Board({
  title,
  hint,
  items,
  metric,
  empty,
}: {
  title: string;
  hint: string;
  items: RankedRestaurant[];
  metric: (r: RankedRestaurant) => React.ReactNode;
  empty: string;
}) {
  return (
    <section className="bg-white rounded-2xl border border-zinc-200 p-3 sm:p-4">
      <div className="flex items-baseline justify-between mb-2 px-1">
        <h2 className="text-base font-bold">{title}</h2>
        <span className="text-xs text-zinc-400">{hint}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-400 text-center py-6">{empty}</p>
      ) : (
        <div className="flex flex-col">
          {items.map((r, i) => (
            <Row key={r.id} r={r} index={i} metric={metric(r)} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function RankPage({ searchParams }: Props) {
  const { cat: catRaw } = await searchParams;
  const category: CategoryKey | null = CATEGORY_KEYS.includes(
    catRaw as CategoryKey
  )
    ? (catRaw as CategoryKey)
    : null;

  const boards = getLeaderboards(category ?? undefined);
  const scope = category ? categoryMeta(category).label : "全部品类";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">🏅 榜单</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            大家用脚投票出来的 · {scope}
          </p>
        </div>
        <Link
          href="/spin"
          className="text-sm px-3 py-1.5 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600 whitespace-nowrap"
        >
          🎯 今天吃什么
        </Link>
      </div>

      <CategoryChips active={category} basePath="/rank" />

      <Board
        title="👑 口碑榜"
        hint="综合评分最高"
        items={boards.topRated}
        empty="还没有足够的评分。"
        metric={(r) => (
          <span className="text-sm">
            <span className="font-bold text-amber-500 tabular-nums">
              {r.avg_score.toFixed(1)} 分
            </span>
            <span className="block text-[11px] text-zinc-400">
              {r.review_count} 人评
            </span>
          </span>
        )}
      />

      <Board
        title="💰 性价比"
        hint="人均最低"
        items={boards.cheapest}
        empty="还没有价格数据。"
        metric={(r) => (
          <span className="text-sm">
            <span className="font-bold text-emerald-600 tabular-nums">
              ¥{Number(r.avg_price).toFixed(0)}
            </span>
            <span className="block text-[11px] text-zinc-400">
              {r.avg_score.toFixed(1)} 分
            </span>
          </span>
        )}
      />

      <Board
        title="🗑️ 最垃圾"
        hint="评分垫底 · 慎入"
        items={boards.worst}
        empty="还没有评分，暂时没有踩雷～"
        metric={(r) => (
          <span className="text-sm">
            <span className="font-bold text-rose-500 tabular-nums">
              {r.avg_score.toFixed(1)} 分
            </span>
            <span className="block text-[11px] text-zinc-400">
              {r.review_count} 人踩
            </span>
          </span>
        )}
      />

      <p className="text-center text-xs text-zinc-400 pb-2">
        榜单实时刷新 · 只统计有测评的地方
      </p>
    </div>
  );
}
