import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ratingDimsForCategory,
  reviewAvgScore,
  modeOf,
} from "@/lib/ratings";
import { RatingBadge } from "@/components/RatingPicker";
import { ScoreBadge } from "@/components/ScoreBadge";
import { ReviewCard } from "@/components/ReviewCard";
import { FavoriteButton } from "@/components/FavoriteButton";
import { CommentSection } from "@/components/CommentSection";
import { getSession } from "@/lib/session";
import {
  getRestaurantByName,
  listRestaurantsByName,
  listReviewsByRestaurant,
  isCrashSite,
  isFavorited,
  countFavorites,
} from "@/lib/queries";
import { categoryMeta } from "@/lib/categories";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cat?: string }>;
};

export default async function RestaurantPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { cat } = await searchParams;
  const name = decodeURIComponent(slug);

  const restaurant = getRestaurantByName(name, cat);
  if (!restaurant) notFound();

  // If user landed on /r/[name] with no ?cat= but there are multiple
  // categories for that name, list siblings so they can switch.
  const siblings = !cat ? listRestaurantsByName(name) : [];
  const cmeta = categoryMeta(restaurant.category);

  const reviews = listReviewsByRestaurant(restaurant.id);
  const dims = ratingDimsForCategory(restaurant.category);
  const agg: Record<string, number | null> = {
    price: modeOf(reviews.map((r) => r.rating_price)),
    taste: modeOf(reviews.map((r) => r.rating_taste)),
    env: modeOf(reviews.map((r) => r.rating_env)),
    service: modeOf(reviews.map((r) => r.rating_service)),
  };
  const avgPrice =
    reviews.length === 0
      ? 0
      : reviews.reduce((sum, r) => sum + Number(r.avg_price), 0) /
        reviews.length;
  const avgScore =
    reviews.length === 0
      ? null
      : reviews.reduce(
          (sum, r) => sum + reviewAvgScore(restaurant.category, r),
          0
        ) / reviews.length;

  const crashed = isCrashSite(restaurant.id);
  const session = await getSession();
  const meId = session.userId ?? null;
  const favCount = countFavorites(restaurant.id);
  const favorited = meId ? isFavorited(meId, restaurant.id) : false;

  const detailed = reviews.filter((r) => r.body.length >= 80 || r.images.length >= 1);
  const quick = reviews.filter((r) => !(r.body.length >= 80 || r.images.length >= 1));

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white rounded-2xl border border-zinc-200 p-5 relative overflow-hidden">
        {crashed && (
          <div className="absolute -right-6 top-3 rotate-12 select-none pointer-events-none">
            <div className="border-4 border-red-600 text-red-600 font-black text-lg px-4 py-1 tracking-widest rounded bg-white/90 shadow-md">
              翻车现场
            </div>
          </div>
        )}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 mb-1">
              {cmeta.emoji} {cmeta.label} · 合集
            </p>
            <h1 className="text-2xl font-bold mb-3">{restaurant.name}</h1>
            <p className="text-sm text-zinc-600">
              共 {reviews.length} 条测评 · 平均 {cmeta.priceLabel} ¥
              {avgPrice.toFixed(0)}
            </p>
          </div>
          {!crashed && <ScoreBadge score={avgScore} size="lg" />}
        </div>
        <div className="mb-4">
          <FavoriteButton
            restaurantId={restaurant.id}
            initialFavorited={favorited}
            initialCount={favCount}
            canAct={Boolean(meId)}
          />
        </div>
        <div className="flex gap-2">
          {dims.map((dim) => (
            <div key={dim.key} className="flex flex-col items-start gap-1 flex-1">
              <span className="text-xs text-zinc-500">{dim.label}</span>
              <RatingBadge value={agg[dim.key]} />
            </div>
          ))}
        </div>

        {siblings.length > 1 && (
          <div className="mt-4 pt-4 border-t border-zinc-100">
            <p className="text-xs text-zinc-500 mb-2">
              同名不同类，共 {siblings.length} 个合集 — 你正在看：
              <span className="ml-1 font-medium">{cmeta.emoji} {cmeta.short}</span>
            </p>
            <div className="flex gap-2 flex-wrap">
              {siblings.map((s) => {
                const m = categoryMeta(s.category);
                const here = s.id === restaurant.id;
                return (
                  <Link
                    key={s.id}
                    href={`/r/${encodeURIComponent(s.name)}?cat=${s.category}`}
                    className={`px-3 py-1 rounded-full text-xs border transition ${
                      here
                        ? `${m.activeBg} ${m.activeText} ${m.activeBorder} ring-2 ${m.activeRing}`
                        : `bg-white text-zinc-600 border-zinc-200 ${m.hoverBorder}`
                    }`}
                  >
                    {m.emoji} {m.short}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          详尽测评
          {detailed.length > 0 && (
            <span className="ml-2 text-xs text-zinc-400">{detailed.length} 条</span>
          )}
        </h2>
        {detailed.length === 0 ? (
          <p className="text-zinc-500 text-sm">还没有详尽测评。</p>
        ) : (
          detailed.map((r) => <ReviewCard key={r.id} review={r} meId={meId} />)
        )}
      </section>

      {quick.length > 0 && (
        <details className="bg-zinc-50 rounded-2xl border border-zinc-200 p-4">
          <summary className="cursor-pointer text-sm text-zinc-600">
            还有 {quick.length} 条快评（仅打分或短评）
          </summary>
          <div className="flex flex-col gap-3 mt-3">
            {quick.map((r) => (
              <ReviewCard key={r.id} review={r} meId={meId} />
            ))}
          </div>
        </details>
      )}

      <section>
        <h2 className="text-lg font-semibold mb-3">评论区</h2>
        <CommentSection
          restaurantId={restaurant.id}
          canPost={Boolean(session.userId)}
          meId={meId}
        />
      </section>
    </div>
  );
}
