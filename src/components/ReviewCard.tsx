import Link from "next/link";
import Image from "next/image";
import { RatingBadge } from "./RatingPicker";
import { ScoreBadge } from "./ScoreBadge";
import { Avatar } from "./Avatar";
import { MentionText } from "./MentionText";
import { OwnerMenu } from "./OwnerMenu";
import {
  ratingDimsForCategory,
  reviewAvgScore,
  offlineStoreMeta,
} from "@/lib/ratings";
import { completenessStars } from "@/lib/quality";
import { categoryMeta } from "@/lib/categories";
import { timeAgo } from "@/lib/time";

export type ReviewCardData = {
  id: string;
  user_id: string;
  user: { nickname: string; avatar_emoji: string | null };
  restaurant: { name: string; category: string };
  extra_categories?: string[];
  avg_price: number;
  price_text?: string | null;
  rating_price: number;
  rating_taste: number;
  rating_env: number;
  rating_service: number;
  body: string;
  images: string[];
  tags: string[];
  anonymous: boolean;
  location?: string | null;
  offline_store?: string | null;
  created_at: string;
  updated_at: string | null;
  mention_map?: Record<string, string>;
  like_count?: number;
};

function QualityStars({ stars }: { stars: 1 | 2 | 3 }) {
  const title =
    stars === 3 ? "详尽测评" : stars === 2 ? "标准测评" : "快评";
  return (
    <span
      title={title}
      className={`text-[10px] tracking-wider ${
        stars === 3 ? "text-amber-500" : stars === 2 ? "text-amber-400" : "text-zinc-300"
      }`}
    >
      {"⭐".repeat(stars)}
      {stars < 3 && <span className="text-zinc-300">{"·".repeat(3 - stars)}</span>}
    </span>
  );
}

export function ReviewCard({
  review,
  meId,
  anonymousOwnerHint = false,
}: {
  review: ReviewCardData;
  meId?: string | null;
  /** On the owner's own profile, flag their anonymous posts so they know
      these count for them but stay anonymous to everyone else. */
  anonymousOwnerHint?: boolean;
}) {
  const dims = ratingDimsForCategory(review.restaurant.category);
  const ratingVals: Record<string, number> = {
    price: review.rating_price,
    taste: review.rating_taste,
    env: review.rating_env,
    service: review.rating_service,
  };
  const avgScore = reviewAvgScore(review.restaurant.category, review);
  const offlineStore =
    review.restaurant.category === "takeout"
      ? offlineStoreMeta(review.offline_store)
      : null;
  const isOwner = !!meId && meId === review.user_id;
  const authorHref = review.anonymous
    ? "#"
    : `/u/${encodeURIComponent(review.user.nickname)}`;

  return (
    <article className="relative bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 transition-all duration-200 hover:border-amber-300 hover:shadow-lg hover:shadow-zinc-200/60 hover:-translate-y-0.5">
      {/* Stretched link: clicking anywhere on the card opens the post.
          Real inner links below carry `relative z-10` to stay clickable. */}
      <Link
        href={`/p/${review.id}`}
        aria-label={`查看 ${review.restaurant.name} 的测评全文`}
        className="absolute inset-0 z-0 rounded-2xl"
      />
      <div className="relative z-10 flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-sm">
          {review.anonymous ? (
            <Avatar emoji={review.user.avatar_emoji} nickname={review.user.nickname} size="sm" />
          ) : (
            <Link href={authorHref} className="relative z-10">
              <Avatar emoji={review.user.avatar_emoji} nickname={review.user.nickname} size="sm" />
            </Link>
          )}
          {review.anonymous ? (
            <span className="font-medium text-zinc-500">{review.user.nickname}</span>
          ) : (
            <Link href={authorHref} className="relative z-10 font-medium text-zinc-800 hover:text-amber-600">
              {review.user.nickname}
            </Link>
          )}
          <span className="text-zinc-400">·</span>
          <span className="text-zinc-500">{timeAgo(review.created_at)}</span>
          {review.updated_at && <span className="text-zinc-400 text-xs">· 已编辑</span>}
          {anonymousOwnerHint && review.anonymous && (
            <span
              title="这条是你匿名发的：算进你的发表数，但别人看你主页时不会显示。"
              className="relative z-10 text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-100 text-zinc-500"
            >
              🕶️ 匿名（仅你可见归属）
            </span>
          )}
        </div>
        {isOwner && <OwnerMenu kind="review" id={review.id} />}
      </div>
      <div className="flex items-start justify-between gap-3 mb-2">
        <Link
          href={`/r/${encodeURIComponent(review.restaurant.name)}?cat=${review.restaurant.category}`}
          className="relative z-10 block w-fit min-w-0"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {[review.restaurant.category, ...(review.extra_categories ?? [])].map(
              (catKey) => {
                const c = categoryMeta(catKey);
                return (
                  <span
                    key={catKey}
                    className={`text-xs px-1.5 py-0.5 rounded-md border ${c.softBg} ${c.softText} ${c.softBorder}`}
                  >
                    {c.emoji} {c.short}
                  </span>
                );
              }
            )}
            <h2 className="text-lg font-semibold hover:text-amber-600">
              {review.restaurant.name}
            </h2>
            <QualityStars
              stars={completenessStars({
                bodyLength: review.body.length,
                imageCount: review.images.length,
                tagCount: review.tags.length,
              })}
            />
          </div>
          <p className="text-xs text-zinc-500">
            {categoryMeta(review.restaurant.category).priceLabel} ¥
            {review.price_text ?? Number(review.avg_price).toFixed(0)}
          </p>
          {review.location && (
            <p className="text-xs text-zinc-500 mt-0.5 truncate">
              📍 {review.location}
            </p>
          )}
          {offlineStore && (
            <p className="text-xs text-zinc-500 mt-0.5">
              🏪 线下门店：{offlineStore.label}
            </p>
          )}
        </Link>
        <ScoreBadge score={avgScore} size="md" />
      </div>
      <div className="flex gap-2 mb-3">
        {dims.map((dim) => (
          <div key={dim.key} className="flex flex-col items-start gap-1 flex-1">
            <span className="text-xs text-zinc-500">{dim.label}</span>
            <RatingBadge value={ratingVals[dim.key]} />
          </div>
        ))}
      </div>
      <div className="text-sm text-zinc-700 line-clamp-3 mb-3">
        <MentionText resolve={review.mention_map}>{review.body}</MentionText>
      </div>
      {review.tags.length > 0 && (
        <div className="relative z-10 flex flex-wrap gap-1.5 mb-3 w-fit">
          {review.tags.map((t) => (
            <Link
              key={t}
              href={`/t/${encodeURIComponent(t)}`}
              className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-600 hover:bg-sky-100"
            >
              #{t}
            </Link>
          ))}
        </div>
      )}
      {review.images.length > 0 && (
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 mb-3">
          {review.images.slice(0, 6).map((src, i) => (
            <Image
              key={i}
              src={src}
              alt=""
              width={96}
              height={96}
              className="h-24 w-24 object-cover rounded-lg flex-shrink-0"
            />
          ))}
        </div>
      )}
      <div className="relative z-10 flex items-center justify-between text-xs text-zinc-500 pointer-events-none">
        <span className="text-amber-600">查看全文 →</span>
        {typeof review.like_count === "number" && (
          <span>👍 {review.like_count}</span>
        )}
      </div>
    </article>
  );
}
