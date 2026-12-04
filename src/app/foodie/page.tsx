import { Suspense } from "react";
import Link from "next/link";
import {
  CATEGORY_KEYS,
  type CategoryKey,
  categoryMeta,
  typeListForCategory,
  dishTypeMeta,
} from "@/lib/categories";
import { SortTabs, type SortKey } from "../SortTabs";
import { CategoryChips } from "../CategoryChips";
import { DishTypeChips } from "../DishTypeChips";
import { ReviewList, ReviewListSkeleton } from "../ReviewList";
import { HomeHero } from "../HomeHero";
import { getSiteStats, getTodaysBirthdays, type FeedSort } from "@/lib/queries";

export const dynamic = "force-dynamic";

const VALID: SortKey[] = ["newest", "hot", "best", "worst"];

type Props = {
  searchParams: Promise<{ sort?: string; cat?: string; type?: string }>;
};

export default async function Home({ searchParams }: Props) {
  const { sort: sortRaw, cat: catRaw, type: typeRaw } = await searchParams;
  const sort: FeedSort = (VALID.includes(sortRaw as SortKey)
    ? (sortRaw as SortKey)
    : "newest") as FeedSort;
  const category: CategoryKey | null = CATEGORY_KEYS.includes(catRaw as CategoryKey)
    ? (catRaw as CategoryKey)
    : null;
  // 品种 (dish_type) sub-filter — only valid inside a category that has types
  // (饭店/外卖 → 主食类型; 饮品 → 饮料类型; 好物/实体店 → none).
  const typeList = typeListForCategory(category);
  const dishType: string | null =
    typeList && typeRaw && typeList.some((t) => t.key === typeRaw)
      ? typeRaw
      : null;

  const sortHeading: Record<FeedSort, string> = {
    newest: "最新测评",
    hot: "🔥 热议中",
    best: "👑 高分精选",
    worst: "💀 翻车现场",
  };
  const catMeta = categoryMeta(category);
  const typeBadge = dishType ? dishTypeMeta(dishType) : null;
  const baseHeading = category
    ? `${catMeta.emoji} ${catMeta.label} · ${sortHeading[sort]}`
    : sortHeading[sort];
  const heading = typeBadge
    ? `${baseHeading} · ${typeBadge.emoji}${typeBadge.label}`
    : baseHeading;

  // Key the Suspense boundary on the filter so chip clicks immediately
  // remount the list area into its skeleton fallback while the new server
  // render streams in, instead of holding the previous list visible.
  const listKey = `${sort}:${category ?? "all"}:${dishType ?? "all"}`;
  const stats = getSiteStats();
  const birthdays = getTodaysBirthdays();

  return (
    <div className="flex flex-col gap-4">
      {birthdays.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 px-4 py-3 flex items-center gap-2 flex-wrap dark:border-rose-900/40 dark:from-rose-950/30 dark:to-amber-950/20">
          <span className="text-lg">🎂</span>
          <span className="text-sm text-zinc-700 dark:text-zinc-200">
            今天是
            {birthdays.map((b, i) => (
              <span key={b.id}>
                {i > 0 && "、"}
                <Link
                  href={`/u/${encodeURIComponent(b.nickname)}`}
                  className="font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  {b.nickname}
                </Link>
              </span>
            ))}
            {" "}的生日，去 TA 主页道声生日快乐吧 🎉
          </span>
        </section>
      )}
      <HomeHero stats={stats} />
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-bold">{heading}</h2>
        <Link
          href="/new"
          className="text-sm px-3 py-1.5 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600"
        >
          + 写测评
        </Link>
      </div>
      <CategoryChips active={category} />
      {typeList && (
        <DishTypeChips
          active={dishType}
          options={typeList}
          colors={{
            activeBg: catMeta.activeBg,
            activeText: catMeta.activeText,
            activeBorder: catMeta.activeBorder,
            activeRing: catMeta.activeRing,
            softBg: catMeta.softBg,
            softText: catMeta.softText,
            softBorder: catMeta.softBorder,
            hoverBorder: catMeta.hoverBorder,
          }}
        />
      )}
      <SortTabs active={sort as SortKey} />
      <Suspense key={listKey} fallback={<ReviewListSkeleton />}>
        <ReviewList sort={sort} category={category} dishType={dishType} />
      </Suspense>
    </div>
  );
}
