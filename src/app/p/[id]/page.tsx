import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import Image from "next/image";
import {
  ratingDimsForCategory,
  reviewAvgScore,
  offlineStoreMeta,
} from "@/lib/ratings";
import { RatingBadge } from "@/components/RatingPicker";
import { ScoreBadge } from "@/components/ScoreBadge";
import { Avatar } from "@/components/Avatar";
import { MentionText } from "@/components/MentionText";
import { OwnerMenu } from "@/components/OwnerMenu";
import { ReactionBar } from "@/components/ReactionBar";
import { CommentSection } from "@/components/CommentSection";
import { LikeButton } from "./LikeButton";
import { getSession } from "@/lib/session";
import {
  getReviewById,
  countLikes,
  isLikedBy,
  listReactions,
} from "@/lib/queries";
import { resolveMentionsAcross } from "@/lib/mentions";
import { parseImages, parseTags } from "@/lib/db";
import { formatDbDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

const ANON_LABEL = "匿名食客";
const ANON_EMOJI = "👤";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = getReviewById(id);
  if (!data) return {};
  const h = await headers();
  const host = h.get("host") ?? "47.76.114.22";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = `${proto}://${host}`;
  const imgs = parseImages(data.images);
  const first = imgs[0]
    ? imgs[0].startsWith("http")
      ? imgs[0]
      : `${base}${imgs[0].startsWith("/") ? "" : "/"}${imgs[0]}`
    : null;
  const who = data.anonymous ? ANON_LABEL : data.nickname;
  const score = reviewAvgScore(data.restaurant_category, data);
  const title = `${data.restaurant_name} ⭐${score.toFixed(1)} · ${who}的测评`;
  const desc =
    (data.body || "").replace(/\s+/g, " ").trim().slice(0, 80) ||
    `${who}在「${data.restaurant_name}」的测评`;
  return {
    title,
    description: desc,
    openGraph: {
      title,
      description: desc,
      type: "article",
      images: first ? [first] : undefined,
    },
    twitter: {
      card: first ? "summary_large_image" : "summary",
      title,
      description: desc,
      images: first ? [first] : undefined,
    },
  };
}

export default async function ReviewDetailPage({ params }: Props) {
  const { id } = await params;
  const data = getReviewById(id);
  if (!data) notFound();

  const likeCount = countLikes(id);
  const session = await getSession();
  const liked = session.userId ? isLikedBy(id, session.userId) : false;
  const reactions = listReactions("review", id, session.userId ?? null);
  const isOwner = session.userId === data.user_id;
  const anonymous = Boolean(data.anonymous);
  const displayName = anonymous ? ANON_LABEL : data.nickname;
  const displayEmoji = anonymous ? ANON_EMOJI : data.avatar_emoji;
  const authorHref = anonymous
    ? null
    : `/u/${encodeURIComponent(data.nickname)}`;

  const dims = ratingDimsForCategory(data.restaurant_category);
  const ratingVals: Record<string, number> = {
    price: data.rating_price,
    taste: data.rating_taste,
    env: data.rating_env,
    service: data.rating_service,
  };
  const avgScore = reviewAvgScore(data.restaurant_category, data);
  const offlineStore =
    data.restaurant_category === "takeout"
      ? offlineStoreMeta(data.offline_store)
      : null;
  const images = parseImages(data.images);
  const tags = parseTags(data.tags);
  const mentionMap = resolveMentionsAcross([data.body]);

  return (
    <article className="flex flex-col gap-5">
      <div className="bg-white rounded-2xl border border-zinc-200 p-5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm">
            {authorHref ? (
              <Link href={authorHref} className="flex items-center gap-2">
                <Avatar emoji={displayEmoji} nickname={displayName} size="md" />
                <span className="font-medium text-zinc-800 hover:text-amber-600">
                  {displayName}
                </span>
              </Link>
            ) : (
              <>
                <Avatar emoji={displayEmoji} nickname={displayName} size="md" />
                <span className="font-medium text-zinc-500">{displayName}</span>
              </>
            )}
            <span className="text-zinc-400">·</span>
            <span className="text-zinc-500">
              {formatDbDateTime(data.created_at)}
            </span>
            {data.updated_at && (
              <span className="text-zinc-400 text-xs">· 已编辑</span>
            )}
          </div>
          {isOwner && <OwnerMenu kind="review" id={data.id} />}
        </div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <Link
            href={`/r/${encodeURIComponent(data.restaurant_name)}`}
            className="block min-w-0"
          >
            <h1 className="text-2xl font-bold hover:text-amber-600">
              {data.restaurant_name}
            </h1>
            <p className="text-sm text-zinc-500">
              作者估人均 ¥{data.price_text ?? Number(data.avg_price).toFixed(0)}
            </p>
            {data.location && (
              <p className="text-sm text-zinc-500 mt-0.5">📍 {data.location}</p>
            )}
            {offlineStore && (
              <p className="text-sm text-zinc-500 mt-0.5">
                🏪 线下门店：{offlineStore.label}
              </p>
            )}
          </Link>
          <ScoreBadge score={avgScore} size="lg" />
        </div>
        <div className="flex gap-2 mb-4">
          {dims.map((dim) => (
            <div key={dim.key} className="flex flex-col items-start gap-1 flex-1">
              <span className="text-xs text-zinc-500">{dim.label}</span>
              <RatingBadge value={ratingVals[dim.key]} />
            </div>
          ))}
        </div>
        <div className="text-base text-zinc-800 leading-relaxed">
          <MentionText resolve={mentionMap}>{data.body}</MentionText>
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {tags.map((t) => (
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
        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mt-4">
            {images.map((src, i) => (
              <div key={i} className="relative w-full h-48 rounded-lg overflow-hidden">
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 50vw, 320px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 pt-4 border-t border-zinc-100 flex flex-col gap-3">
          <ReactionBar
            targetType="review"
            targetId={data.id}
            initial={reactions}
            canReact={Boolean(session.userId)}
          />
          <div className="flex items-center justify-between">
            <LikeButton
              reviewId={data.id}
              initialLiked={liked}
              initialCount={likeCount}
              canLike={Boolean(session.userId)}
            />
            <Link
              href={`/r/${encodeURIComponent(data.restaurant_name)}`}
              className="text-sm text-amber-600"
            >
              看「{data.restaurant_name}」全部测评 →
            </Link>
          </div>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-bold">评论</h2>
        <CommentSection
          reviewId={data.id}
          canPost={Boolean(session.userId)}
          meId={session.userId ?? null}
        />
      </section>
    </article>
  );
}
