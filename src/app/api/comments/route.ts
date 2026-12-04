import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, uuid, parseImages } from "@/lib/db";
import { getSession } from "@/lib/session";
import { extractMentions, resolveMentionMap, resolveMentionsAcross } from "@/lib/mentions";
import {
  createNotification,
  getUserById,
  getUserByNickname,
} from "@/lib/queries";

export const runtime = "nodejs";

const postSchema = z
  .object({
    restaurant_id: z.string().optional(),
    review_id: z.string().optional(),
    body: z.string().trim().max(500).default(""),
    images: z.array(z.string().max(300)).max(3).optional(),
    parent_id: z.string().nullable().optional(),
  })
  .refine((d) => Boolean(d.restaurant_id) || Boolean(d.review_id), {
    message: "需要 restaurant_id 或 review_id",
  })
  .refine((d) => d.body.trim().length > 0 || (d.images?.length ?? 0) > 0, {
    message: "评论不能为空",
  });

type CommentRow = {
  id: string;
  user_id: string;
  body: string;
  images: string;
  created_at: string;
  updated_at: string | null;
  parent_id: string | null;
  nickname: string;
  avatar_emoji: string | null;
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const restaurantId = url.searchParams.get("restaurant_id");
  const reviewId = url.searchParams.get("review_id");
  if (!restaurantId && !reviewId) {
    return NextResponse.json(
      { error: "missing restaurant_id or review_id" },
      { status: 400 }
    );
  }
  const db = getDb();
  // Review comments live on a specific review; restaurant comments are the
  // shared wall (review_id IS NULL) so the two collections never bleed together.
  const where = reviewId ? "c.review_id = ?" : "c.restaurant_id = ? AND c.review_id IS NULL";
  const arg = reviewId ?? restaurantId!;
  const rows = db
    .prepare(
      `SELECT c.id, c.user_id, c.body, c.images, c.created_at, c.updated_at, c.parent_id,
              u.nickname, u.avatar_emoji
       FROM comments c JOIN users u ON u.id = c.user_id
       WHERE ${where}
       ORDER BY c.created_at ASC
       LIMIT 500`
    )
    .all(arg) as CommentRow[];
  const comments = rows.map((c) => ({
    id: c.id,
    user_id: c.user_id,
    body: c.body,
    images: parseImages(c.images),
    created_at: c.created_at,
    updated_at: c.updated_at,
    parent_id: c.parent_id,
    user: { nickname: c.nickname, avatar_emoji: c.avatar_emoji },
  }));
  const mentionMap = resolveMentionsAcross(rows.map((r) => r.body));
  return NextResponse.json({ comments, mention_map: mentionMap });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = postSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const db = getDb();

  // A comment targets either a review or a restaurant. For review comments we
  // also need the review's restaurant_id (the column is NOT NULL) and its
  // author (so the author gets pinged when someone comments on their review).
  const reviewId = parsed.data.review_id ?? null;
  let restaurantId = parsed.data.restaurant_id ?? null;
  let reviewAuthorId: string | null = null;
  if (reviewId) {
    const review = db
      .prepare("SELECT user_id, restaurant_id FROM reviews WHERE id = ?")
      .get(reviewId) as { user_id: string; restaurant_id: string } | undefined;
    if (!review) {
      return NextResponse.json({ error: "测评不存在" }, { status: 404 });
    }
    restaurantId = review.restaurant_id;
    reviewAuthorId = review.user_id;
  }
  if (!restaurantId) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }

  const commentId = uuid();
  db.prepare(
    "INSERT INTO comments (id, restaurant_id, review_id, user_id, body, parent_id, images) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    commentId,
    restaurantId,
    reviewId,
    session.userId,
    parsed.data.body,
    parsed.data.parent_id ?? null,
    JSON.stringify(parsed.data.images ?? [])
  );

  // Fire off notifications, best-effort.
  const me = getUserById(session.userId);
  const restaurant = db
    .prepare("SELECT name FROM restaurants WHERE id = ?")
    .get(restaurantId) as { name: string } | undefined;
  const snippet =
    parsed.data.body.slice(0, 60) ||
    (parsed.data.images?.length ? "[图片]" : "");
  const notified = new Set<string>([session.userId]);

  if (parsed.data.parent_id) {
    // 1a) Reply to another comment → notify that comment's author.
    const parent = db
      .prepare("SELECT user_id FROM comments WHERE id = ?")
      .get(parsed.data.parent_id) as { user_id: string } | undefined;
    if (parent && !notified.has(parent.user_id)) {
      notified.add(parent.user_id);
      createNotification(parent.user_id, "reply", {
        comment_id: commentId,
        parent_id: parsed.data.parent_id,
        restaurant_id: restaurantId,
        restaurant_name: restaurant?.name,
        review_id: reviewId ?? undefined,
        from_user_id: me?.id,
        from_nickname: me?.nickname,
        from_avatar_emoji: me?.avatar_emoji,
        snippet,
      });
    }
  } else if (reviewId && reviewAuthorId && !notified.has(reviewAuthorId)) {
    // 1b) Top-level comment on a review → notify the review's author.
    notified.add(reviewAuthorId);
    createNotification(reviewAuthorId, "reply", {
      comment_id: commentId,
      review_comment: true,
      restaurant_id: restaurantId,
      restaurant_name: restaurant?.name,
      review_id: reviewId,
      from_user_id: me?.id,
      from_nickname: me?.nickname,
      from_avatar_emoji: me?.avatar_emoji,
      snippet,
    });
  }

  // 2) Mention notifications for every @nickname (resolved through aliases)
  const names = extractMentions(parsed.data.body);
  if (names.length > 0) {
    const map = resolveMentionMap(names); // old → current
    for (const name of new Set(Object.values(map))) {
      const target = getUserByNickname(name);
      if (!target || notified.has(target.id)) continue;
      notified.add(target.id);
      createNotification(target.id, "mention", {
        target_kind: reviewId ? "review" : "comment",
        target_id: reviewId ?? commentId,
        restaurant_id: restaurantId,
        restaurant_name: restaurant?.name,
        review_id: reviewId ?? undefined,
        from_user_id: me?.id,
        from_nickname: me?.nickname,
        from_avatar_emoji: me?.avatar_emoji,
        snippet,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
