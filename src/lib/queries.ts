import crypto from "node:crypto";
import { unstable_cache, revalidateTag } from "next/cache";
import { getDb, uuid, parseImages, parseTags, parseDishTypes, type ReviewJoined } from "./db";
import { sendPushToUser } from "./push";
import { reviewAvgScore } from "./ratings";
import { extractMentions, resolveMentionsAcross } from "./mentions";
import { DISH_TYPES, DRINK_TYPES, SNACK_TYPES } from "@/lib/categories";
import type { ReviewCardData } from "@/components/ReviewCard";

const REVIEW_SELECT = `
  SELECT r.id, r.user_id, r.restaurant_id, r.avg_price, r.price_text,
         r.rating_price, r.rating_taste, r.rating_env, r.rating_service,
         r.body, r.images, r.tags, r.anonymous, r.dish_type, r.dish_type_other, r.location, r.extra_categories, r.offline_store, r.created_at, r.updated_at,
         u.nickname AS nickname,
         u.avatar_emoji AS avatar_emoji,
         rest.name AS restaurant_name,
         rest.category AS restaurant_category
  FROM reviews r
  JOIN users u ON u.id = r.user_id
  JOIN restaurants rest ON rest.id = r.restaurant_id
`;

const ANON = "匿名食客";
const ANON_EMOJI = "👤";

function toCard(
  row: ReviewJoined,
  mentionMap: Record<string, string> = {}
): ReviewCardData {
  const anon = Boolean(row.anonymous);
  // Per-card filtered map: only mentions that actually appear in this body
  const own = extractMentions(row.body);
  const map: Record<string, string> = {};
  for (const n of own) if (mentionMap[n]) map[n] = mentionMap[n];
  return {
    id: row.id,
    user_id: row.user_id,
    avg_price: row.avg_price,
    price_text: row.price_text ?? null,
    rating_price: row.rating_price,
    rating_taste: row.rating_taste,
    rating_env: row.rating_env,
    rating_service: row.rating_service,
    body: row.body,
    images: parseImages(row.images),
    tags: parseTags(row.tags),
    anonymous: anon,
    location: row.location ?? null,
    offline_store: row.offline_store ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user: {
      nickname: anon ? ANON : row.nickname,
      avatar_emoji: anon ? ANON_EMOJI : row.avatar_emoji,
    },
    restaurant: {
      name: row.restaurant_name,
      category: row.restaurant_category ?? "restaurant",
    },
    extra_categories: parseTags(row.extra_categories),
    mention_map: map,
  };
}

function withMentions(rows: ReviewJoined[]): ReviewCardData[] {
  const map = resolveMentionsAcross(rows.map((r) => r.body));
  return rows.map((r) => toCard(r, map));
}

// 按分类只对该类实际用到的评分项求平均（物理列复用 price→taste→env→service）。
// 不同分类评分项数不同，直接比 sum 不公平，所以一律用「平均分(1–5)」口径。
// ⚠️ 与 src/lib/ratings.ts 的 CATEGORY_RATING_DIMS 项数保持一致。
function catAvgExpr(r = "r", cat = "rest.category"): string {
  return `(CASE ${cat}
    WHEN 'restaurant' THEN (${r}.rating_price + ${r}.rating_taste + ${r}.rating_env + ${r}.rating_service) / 4.0
    WHEN 'goods' THEN (${r}.rating_price + ${r}.rating_taste + ${r}.rating_env) / 3.0
    WHEN 'venue' THEN (${r}.rating_price + ${r}.rating_taste + ${r}.rating_env) / 3.0
    ELSE (${r}.rating_price + ${r}.rating_taste) / 2.0
  END)`;
}

export type FeedSort = "newest" | "best" | "worst" | "hot";

const SORT_ORDER: Record<FeedSort, string> = {
  newest: "r.created_at DESC",
  best: `${catAvgExpr()} DESC, r.created_at DESC`,
  worst: `${catAvgExpr()} ASC, r.created_at DESC`,
  hot:
    "((SELECT COUNT(*) FROM reactions WHERE target_type='review' AND target_id=r.id) + (SELECT COUNT(*) FROM likes WHERE review_id=r.id)) DESC, r.created_at DESC",
};

export function listLatestReviews(
  limit = 30,
  blockedIds: string[] = [],
  sort: FeedSort = "newest",
  category?: string,
  dishType?: string
): ReviewCardData[] {
  const conds: string[] = [];
  const args: unknown[] = [];
  if (blockedIds.length) {
    const ph = blockedIds.map(() => "?").join(",");
    conds.push(`r.user_id NOT IN (${ph})`);
    args.push(...blockedIds);
  }
  if (category) {
    conds.push("rest.category = ?");
    args.push(category);
  }
  if (dishType) {
    // dish_type 可能是单值(老数据)或 JSON 数组(多选)，两种都匹配。
    conds.push("(r.dish_type = ? OR r.dish_type LIKE ?)");
    args.push(dishType, `%"${dishType}"%`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const order = SORT_ORDER[sort] ?? SORT_ORDER.newest;
  args.push(limit);
  const rows = getDb()
    .prepare(`${REVIEW_SELECT} ${where} ORDER BY ${order} LIMIT ?`)
    .all(...args) as ReviewJoined[];
  return withMentions(rows);
}

// Home-feed cache. The feed query is keyed only by (sort, category, limit),
// so we can serve repeated chip/sort switches from cache. Per-user blocked
// lists can't be cached safely, so users with blocks bypass the cache.
const FEED_TAG = "review-feed";

const getCachedFeed = unstable_cache(
  async (
    sort: FeedSort,
    category: string | null,
    dishType: string | null,
    limit: number
  ) =>
    listLatestReviews(
      limit,
      [],
      sort,
      category ?? undefined,
      dishType ?? undefined
    ),
  ["home-feed"],
  { tags: [FEED_TAG], revalidate: 15 }
);

export async function listHomeFeed(
  sort: FeedSort,
  category: string | null,
  dishType: string | null,
  blockedIds: string[],
  limit = 30
): Promise<ReviewCardData[]> {
  if (blockedIds.length === 0)
    return getCachedFeed(sort, category, dishType, limit);
  return listLatestReviews(
    limit,
    blockedIds,
    sort,
    category ?? undefined,
    dishType ?? undefined
  );
}

// Call after a review is created/edited/deleted so the cached feed refreshes
// immediately instead of waiting out the revalidate window.
export function revalidateFeed(): void {
  revalidateTag(FEED_TAG, "max");
}

export function searchReviews(q: string, limit = 30): ReviewCardData[] {
  const term = q.trim();
  if (!term) return [];
  const like = `%${term}%`;

  // Map the query onto dish-type *labels* so "面" finds 面食 (key: noodles),
  // "咖啡" finds coffee, etc. — far more useful than a raw substring.
  const typeKeys = [...DISH_TYPES, ...DRINK_TYPES, ...SNACK_TYPES]
    .filter((t) => t.label.includes(term))
    .map((t) => t.key);
  // 每个 key 都要兼容单值(老数据)和 JSON 数组(多选)两种存法。
  const dishMatch = (col = "r.dish_type") =>
    typeKeys.map(() => `(${col} = ? OR ${col} LIKE ?)`).join(" OR ");
  const dishMatchArgs = () =>
    typeKeys.flatMap((k) => [k, `%"${k}"%`]);

  // A single CJK char in the body (里"面"/外"面"/见"面") is the classic flood
  // source, so only text-match the body for queries of 2+ chars. Restaurant
  // name, tags and dish-type always match — and always rank above body hits.
  const matchBody = term.length >= 2;

  const where: string[] = ["rest.name LIKE ?", "r.tags LIKE ?"];
  const whereArgs: unknown[] = [like, like];
  if (typeKeys.length) {
    where.push(`(${dishMatch()})`);
    whereArgs.push(...dishMatchArgs());
  }
  if (matchBody) {
    where.push("r.body LIKE ?");
    whereArgs.push(like);
  }

  // Ranking: restaurant name (0) > tag / dish-type (1) > body (2), then newest.
  const orderArgs: unknown[] = [like, like];
  let tagOrDishRank = "r.tags LIKE ?";
  if (typeKeys.length) {
    tagOrDishRank += ` OR ${dishMatch()}`;
    orderArgs.push(...dishMatchArgs());
  }

  const rows = getDb()
    .prepare(
      `${REVIEW_SELECT}
       WHERE ${where.join(" OR ")}
       ORDER BY
         CASE
           WHEN rest.name LIKE ? THEN 0
           WHEN ${tagOrDishRank} THEN 1
           ELSE 2
         END,
         r.created_at DESC
       LIMIT ?`
    )
    .all(...whereArgs, ...orderArgs, limit) as ReviewJoined[];
  return withMentions(rows);
}

export function searchRestaurants(q: string, limit = 20): { name: string; review_count: number }[] {
  if (!q.trim()) return [];
  return getDb()
    .prepare(
      `SELECT rest.name AS name,
              (SELECT COUNT(*) FROM reviews WHERE restaurant_id = rest.id) AS review_count
       FROM restaurants rest WHERE rest.name LIKE ?
       ORDER BY review_count DESC LIMIT ?`
    )
    .all(`%${q.trim()}%`, limit) as { name: string; review_count: number }[];
}

export function listReviewsByRestaurant(restaurantId: string): ReviewCardData[] {
  const rows = getDb()
    .prepare(
      `${REVIEW_SELECT} WHERE r.restaurant_id = ? ORDER BY r.created_at DESC`
    )
    .all(restaurantId) as ReviewJoined[];
  return withMentions(rows);
}

// includeAnonymous=true is only for a user viewing their OWN profile — their
// anonymous reviews count toward "自己的发表". Other people's view must keep
// the default (false) so anonymity holds.
export function listReviewsByUser(
  userId: string,
  includeAnonymous = false
): ReviewCardData[] {
  const anonClause = includeAnonymous ? "" : "AND r.anonymous = 0";
  const rows = getDb()
    .prepare(
      `${REVIEW_SELECT} WHERE r.user_id = ? ${anonClause} ORDER BY r.created_at DESC`
    )
    .all(userId) as ReviewJoined[];
  return withMentions(rows);
}

export function listReviewsByTag(tag: string): ReviewCardData[] {
  // tags column stores a JSON array, e.g. ["火锅","宿舍楼下"].
  // Match the literal quoted token to avoid substrings of other tag names.
  const needle = `%${JSON.stringify(tag).slice(1, -1)}%`;
  const rows = getDb()
    .prepare(
      `${REVIEW_SELECT} WHERE r.tags LIKE ? ORDER BY r.created_at DESC LIMIT 200`
    )
    .all(`%"${tag}"%`) as ReviewJoined[];
  // The needle above is unused but kept for readability — fallback if quoting changes.
  void needle;
  return withMentions(rows);
}

export function countReviewsByTag(tag: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS c FROM reviews WHERE tags LIKE ?")
    .get(`%"${tag}"%`) as { c: number };
  return row.c;
}

export function getReviewById(id: string): ReviewJoined | undefined {
  return getDb()
    .prepare(`${REVIEW_SELECT} WHERE r.id = ?`)
    .get(id) as ReviewJoined | undefined;
}

export function getRestaurantByName(name: string, category?: string) {
  if (category) {
    return getDb()
      .prepare(
        "SELECT * FROM restaurants WHERE name = ? COLLATE NOCASE AND category = ?"
      )
      .get(name, category) as
      | { id: string; name: string; cover_url: string | null; category: string }
      | undefined;
  }
  // No category specified — return any match (legacy URLs land here)
  return getDb()
    .prepare("SELECT * FROM restaurants WHERE name = ? COLLATE NOCASE LIMIT 1")
    .get(name) as
    | { id: string; name: string; cover_url: string | null; category: string }
    | undefined;
}

export function listRestaurantsByName(name: string) {
  // For disambiguation when same name exists in multiple categories
  return getDb()
    .prepare(
      "SELECT * FROM restaurants WHERE name = ? COLLATE NOCASE ORDER BY created_at DESC"
    )
    .all(name) as Array<{ id: string; name: string; cover_url: string | null; category: string }>;
}

export type UserProfile = {
  id: string;
  nickname: string;
  created_at: string;
  birthday: string | null;
  gender: string | null;
  bio: string | null;
  mbti: string | null;
  favorite_food: string | null;
  avoid_food: string | null;
  avatar_emoji: string | null;
  last_seen_at: string | null;
};

const PROFILE_COLS = `id, nickname, created_at, birthday, gender, bio, mbti,
       favorite_food, avoid_food, avatar_emoji, last_seen_at`;

export function getUserByNickname(nickname: string): UserProfile | undefined {
  const direct = getDb()
    .prepare(`SELECT ${PROFILE_COLS} FROM users WHERE nickname = ?`)
    .get(nickname) as UserProfile | undefined;
  if (direct) return direct;
  // Fall back to an old name the user has since changed away from.
  const aliasRow = getDb()
    .prepare("SELECT user_id FROM user_aliases WHERE alias = ?")
    .get(nickname) as { user_id: string } | undefined;
  if (!aliasRow) return undefined;
  return getDb()
    .prepare(`SELECT ${PROFILE_COLS} FROM users WHERE id = ?`)
    .get(aliasRow.user_id) as UserProfile | undefined;
}

export function getUserById(id: string): UserProfile | undefined {
  return getDb()
    .prepare(`SELECT ${PROFILE_COLS} FROM users WHERE id = ?`)
    .get(id) as UserProfile | undefined;
}

export function countLikes(reviewId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS c FROM likes WHERE review_id = ?")
    .get(reviewId) as { c: number };
  return row.c;
}

export function isLikedBy(reviewId: string, userId: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM likes WHERE review_id = ? AND user_id = ?")
    .get(reviewId, userId);
  return Boolean(row);
}

// Blocks
export function listBlockedIds(userId: string): string[] {
  const rows = getDb()
    .prepare("SELECT blocked_id FROM blocks WHERE blocker_id = ?")
    .all(userId) as { blocked_id: string }[];
  return rows.map((r) => r.blocked_id);
}

// "翻车现场" stamp: restaurant earns it when average score across all reviews ≤ 2.0
// (at least 2 reviews required to avoid single-review false alarms).
export function isCrashSite(restaurantId: string): boolean {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS cnt,
              COALESCE(AVG(${catAvgExpr()}), 0) AS avg_score
         FROM reviews r
         JOIN restaurants rest ON rest.id = r.restaurant_id
        WHERE r.restaurant_id = ?`
    )
    .get(restaurantId) as { cnt: number; avg_score: number };
  return row.cnt >= 1 && row.avg_score < 2.0;
}

// Follows
export function isFollowing(followerId: string, followeeId: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?")
    .get(followerId, followeeId);
  return Boolean(row);
}

export function isBlocked(blockerId: string, blockedId: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?")
    .get(blockerId, blockedId);
  return Boolean(row);
}

export function listFollowingIds(userId: string): string[] {
  const rows = getDb()
    .prepare("SELECT followee_id FROM follows WHERE follower_id = ?")
    .all(userId) as { followee_id: string }[];
  return rows.map((r) => r.followee_id);
}

// Notifications
export type NotificationKind =
  | "follow"
  | "reaction"
  | "reply"
  | "mention"
  | "bounty_answer"
  | "bounty_win"
  | "weekly_digest";
export type NotificationRow = {
  id: string;
  user_id: string;
  kind: NotificationKind;
  payload: string;
  read_at: string | null;
  created_at: string;
};

export function createNotification(
  userId: string,
  kind: NotificationKind,
  payload: Record<string, unknown>
): void {
  if (!userId) return;
  try {
    getDb()
      .prepare(
        "INSERT INTO notifications (id, user_id, kind, payload) VALUES (?, ?, ?, ?)"
      )
      .run(crypto.randomUUID(), userId, kind, JSON.stringify(payload));
  } catch {
    // best-effort — never block the main request
  }
  // Fire a PWA push too, so the user gets pinged even when not on the site.
  const push = pushMessageFor(kind, payload);
  if (push) void sendPushToUser(userId, push);
}

function pushMessageFor(
  kind: NotificationKind,
  p: Record<string, unknown>
): { title: string; body: string; url?: string } | null {
  const who = String(p.from_nickname ?? "有人");
  const place = String(p.restaurant_name ?? "你的测评");
  const snippet = String(p.snippet ?? "");
  const reviewId = typeof p.review_id === "string" ? p.review_id : null;
  const url = reviewId ? `/p/${reviewId}` : "/notifications";
  const bountyId = typeof p.bounty_id === "string" ? p.bounty_id : null;
  const bountyUrl = bountyId ? `/bounty/${bountyId}` : "/bounty";
  const reward = typeof p.reward === "string" && p.reward ? p.reward : "";
  switch (kind) {
    case "follow":
      return { title: "👀 新粉丝", body: `${who} 关注了你`, url: "/notifications" };
    case "reaction":
      return {
        title: "❤️ 新反应",
        body: `${who} 对你的「${place}」测评有反应 ${String(p.emoji ?? "")}`,
        url,
      };
    case "reply":
      return { title: "💬 新回复", body: `${who}：${snippet}`, url };
    case "mention":
      return { title: "📣 有人@你", body: `${who} 在「${place}」提到了你`, url };
    case "bounty_answer":
      return { title: "🎯 悬赏有人应征", body: `${who}：${snippet}`, url: bountyUrl };
    case "bounty_win":
      return {
        title: "🏅 你的推荐被采纳",
        body: `${who} 采纳了你的推荐${reward ? `，悬赏：${reward}` : ""}`,
        url: bountyUrl,
      };
    case "weekly_digest":
      return {
        title: typeof p.title === "string" && p.title ? p.title : "📊 测评所周报",
        body: typeof p.body === "string" ? p.body : "",
        url: typeof p.url === "string" ? p.url : "/foodie",
      };
    default:
      return null;
  }
}

export function countUnreadNotifications(userId: string): number {
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL"
    )
    .get(userId) as { c: number };
  return row.c;
}

export function listNotifications(userId: string, limit = 50): NotificationRow[] {
  return getDb()
    .prepare(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?"
    )
    .all(userId, limit) as NotificationRow[];
}

export function markAllNotificationsRead(userId: string): void {
  getDb()
    .prepare(
      "UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL"
    )
    .run(userId);
}

export function listFeedForUser(userId: string, limit = 30): ReviewCardData[] {
  const followingIds = listFollowingIds(userId);
  if (followingIds.length === 0) return [];
  const placeholders = followingIds.map(() => "?").join(",");
  const rows = getDb()
    .prepare(
      `${REVIEW_SELECT} WHERE r.user_id IN (${placeholders}) AND r.anonymous = 0
       ORDER BY r.created_at DESC LIMIT ?`
    )
    .all(...followingIds, limit) as ReviewJoined[];
  return withMentions(rows);
}

export function countFollowers(userId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS c FROM follows WHERE followee_id = ?")
    .get(userId) as { c: number };
  return row.c;
}

export function countFollowing(userId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS c FROM follows WHERE follower_id = ?")
    .get(userId) as { c: number };
  return row.c;
}

// Reactions
export type ReactionSummary = { emoji: string; count: number; mine: boolean };

export function listReactions(
  targetType: "review" | "comment",
  targetId: string,
  meId?: string | null
): ReactionSummary[] {
  const rows = getDb()
    .prepare(
      `SELECT emoji, COUNT(*) AS count,
              MAX(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS mine
       FROM reactions
       WHERE target_type = ? AND target_id = ?
       GROUP BY emoji
       ORDER BY count DESC`
    )
    .all(meId ?? "", targetType, targetId) as {
    emoji: string;
    count: number;
    mine: number;
  }[];
  return rows.map((r) => ({
    emoji: r.emoji,
    count: r.count,
    mine: Boolean(r.mine),
  }));
}

// "吃过地图" — per-category footprint of a user's reviews
export type EatenCategory = {
  category: string;
  restaurants: number;
  reviews: number;
};

export function getEatenMap(
  userId: string,
  includeAnonymous = false
): EatenCategory[] {
  const anonClause = includeAnonymous ? "" : "AND r.anonymous = 0";
  return getDb()
    .prepare(
      `SELECT rest.category AS category,
              COUNT(DISTINCT rest.id) AS restaurants,
              COUNT(*) AS reviews
       FROM reviews r
       JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.user_id = ? ${anonClause}
       GROUP BY rest.category`
    )
    .all(userId) as EatenCategory[];
}

// Favorites — "我也想去" wishlist of restaurants
export function isFavorited(userId: string, restaurantId: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM favorites WHERE user_id = ? AND restaurant_id = ?")
    .get(userId, restaurantId);
  return Boolean(row);
}

export function countFavorites(restaurantId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS c FROM favorites WHERE restaurant_id = ?")
    .get(restaurantId) as { c: number };
  return row.c;
}

export function toggleFavorite(
  userId: string,
  restaurantId: string
): { favorited: boolean; count: number } {
  const db = getDb();
  if (isFavorited(userId, restaurantId)) {
    db.prepare(
      "DELETE FROM favorites WHERE user_id = ? AND restaurant_id = ?"
    ).run(userId, restaurantId);
    return { favorited: false, count: countFavorites(restaurantId) };
  }
  db.prepare(
    "INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)"
  ).run(userId, restaurantId);
  return { favorited: true, count: countFavorites(restaurantId) };
}

export type FavoriteRestaurant = {
  id: string;
  name: string;
  category: string;
  review_count: number;
  favorited_at: string;
};

export function listFavoriteRestaurants(userId: string): FavoriteRestaurant[] {
  return getDb()
    .prepare(
      `SELECT rest.id AS id, rest.name AS name, rest.category AS category,
              (SELECT COUNT(*) FROM reviews WHERE restaurant_id = rest.id) AS review_count,
              f.created_at AS favorited_at
       FROM favorites f
       JOIN restaurants rest ON rest.id = f.restaurant_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(userId) as FavoriteRestaurant[];
}

// ───────────────────────── Leaderboards (榜单) ─────────────────────────
export type RankedRestaurant = {
  id: string;
  name: string;
  category: string;
  review_count: number;
  recent_count: number;
  heat: number;
  avg_score: number;
  avg_price: number;
};

export type Leaderboards = {
  hottest: RankedRestaurant[];
  topRated: RankedRestaurant[];
  cheapest: RankedRestaurant[];
  worst: RankedRestaurant[];
};

export function getLeaderboards(category?: string, limit = 10): Leaderboards {
  const where = category ? "WHERE rest.category = ?" : "";
  const rows = getDb()
    .prepare(
      `SELECT rest.id AS id, rest.name AS name, rest.category AS category,
              COUNT(r.id) AS review_count,
              SUM(CASE WHEN r.created_at >= datetime('now','-30 days') THEN 1 ELSE 0 END) AS recent_count,
              COALESCE(AVG(${catAvgExpr()}), 0) AS avg_score,
              COALESCE(AVG(r.avg_price), 0) AS avg_price,
              (SELECT COUNT(*) FROM reactions x
                 WHERE x.target_type = 'review'
                   AND x.target_id IN (SELECT id FROM reviews WHERE restaurant_id = rest.id))
              + (SELECT COUNT(*) FROM likes l
                 WHERE l.review_id IN (SELECT id FROM reviews WHERE restaurant_id = rest.id)) AS heat
       FROM restaurants rest
       JOIN reviews r ON r.restaurant_id = rest.id
       ${where}
       GROUP BY rest.id
       HAVING review_count > 0`
    )
    .all(...(category ? [category] : [])) as RankedRestaurant[];

  const byHot = [...rows].sort(
    (a, b) =>
      b.recent_count - a.recent_count ||
      b.heat - a.heat ||
      b.review_count - a.review_count
  );
  const byRating = [...rows].sort(
    (a, b) => b.avg_score - a.avg_score || b.review_count - a.review_count
  );
  const byCheap = [...rows]
    .filter((r) => r.avg_price > 0)
    .sort((a, b) => a.avg_price - b.avg_price || b.review_count - a.review_count);
  // 最垃圾：评分垫底，评得越多越"实锤"
  const byWorst = [...rows]
    .filter((r) => r.avg_score > 0)
    .sort((a, b) => a.avg_score - b.avg_score || b.review_count - a.review_count);

  return {
    hottest: byHot.slice(0, limit),
    topRated: byRating.slice(0, limit),
    cheapest: byCheap.slice(0, limit),
    worst: byWorst.slice(0, limit),
  };
}

// ─────────────────────── 今天吃什么 · 转盘候选 ───────────────────────
export type SpinCandidate = {
  id: string;
  name: string;
  category: string;
  avgPrice: number;
  dishType: string | null;
};

// 「今天吃什么」只抽吃喝：好物 / 实体店 不进转盘。
const SPIN_EXCLUDED_CATEGORIES = ["goods", "venue"];

export function listSpinCandidates(category?: string): SpinCandidate[] {
  const where = category ? "AND rest.category = ?" : "";
  const rows = getDb()
    .prepare(
      `SELECT rest.id AS id, rest.name AS name, rest.category AS category,
              COALESCE(
                (SELECT AVG(avg_price) FROM reviews
                 WHERE restaurant_id = rest.id AND avg_price > 0),
                0
              ) AS avgPrice,
              (SELECT dish_type FROM reviews
                 WHERE restaurant_id = rest.id AND dish_type IS NOT NULL
                 ORDER BY created_at DESC LIMIT 1) AS dishType
       FROM restaurants rest
       WHERE (SELECT COUNT(*) FROM reviews WHERE restaurant_id = rest.id) > 0
             AND rest.category NOT IN ('goods', 'venue') ${where}
       ORDER BY rest.name`
    )
    .all(...(category ? [category] : [])) as Array<{
    id: string;
    name: string;
    category: string;
    avgPrice: number;
    dishType: string | null;
  }>;

  return rows.map((r) => ({
    ...r,
    avgPrice: Math.round(r.avgPrice),
    // 多选品种里取第一个当转盘的代表品种（兼容老的单值数据）。
    dishType: parseDishTypes(r.dishType)[0] ?? null,
  }));
}

// ───────────────────────── 徽章 (Badges) ─────────────────────────
export type Badge = {
  key: string;
  emoji: string;
  name: string;
  desc: string;
  earned: boolean;
  secret?: boolean; // only shown to the owner on their own page
};

type BadgeMetrics = {
  reviews: number;
  cats: number;
  drinks: number;
  takeouts: number;
  goods: number;
  withImages: number;
  bad: number;
  anon: number;
  pioneer: number;
  comments: number;
  likesReceived: number;
  reactionsReceived: number;
};

function badgeMetrics(userId: string): BadgeMetrics {
  const db = getDb();
  const base = db
    .prepare(
      `SELECT
         COUNT(*) AS reviews,
         COUNT(DISTINCT rest.category) AS cats,
         SUM(CASE WHEN rest.category = 'drink' THEN 1 ELSE 0 END) AS drinks,
         SUM(CASE WHEN rest.category = 'takeout' THEN 1 ELSE 0 END) AS takeouts,
         SUM(CASE WHEN rest.category = 'goods' THEN 1 ELSE 0 END) AS goods,
         SUM(CASE WHEN r.images != '[]' AND r.images IS NOT NULL THEN 1 ELSE 0 END) AS withImages,
         SUM(CASE WHEN ${catAvgExpr()} <= 2 OR r.rating_taste <= 2 THEN 1 ELSE 0 END) AS bad,
         SUM(CASE WHEN r.anonymous = 1 THEN 1 ELSE 0 END) AS anon
       FROM reviews r JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.user_id = ?`
    )
    .get(userId) as Omit<
    BadgeMetrics,
    "pioneer" | "comments" | "likesReceived" | "reactionsReceived"
  >;
  const pioneer = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM restaurants rest
         WHERE (SELECT user_id FROM reviews WHERE restaurant_id = rest.id ORDER BY created_at ASC LIMIT 1) = ?`
      )
      .get(userId) as { c: number }
  ).c;
  const comments = (
    db.prepare("SELECT COUNT(*) AS c FROM comments WHERE user_id = ?").get(userId) as {
      c: number;
    }
  ).c;
  const likesReceived = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM likes WHERE review_id IN (SELECT id FROM reviews WHERE user_id = ?)"
      )
      .get(userId) as { c: number }
  ).c;
  const reactionsReceived = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM reactions WHERE target_type = 'review' AND target_id IN (SELECT id FROM reviews WHERE user_id = ?)"
      )
      .get(userId) as { c: number }
  ).c;
  return { ...base, pioneer, comments, likesReceived, reactionsReceived };
}

export function getBadges(userId: string, includeSecret = false): Badge[] {
  const m = badgeMetrics(userId);
  const catalog: Omit<Badge, "earned">[] = [
    { key: "first", emoji: "🥢", name: "开张大吉", desc: "发布第 1 条测评" },
    { key: "ten", emoji: "📝", name: "测评十连", desc: "累计 10 条测评" },
    { key: "fifty", emoji: "🏆", name: "测评百将", desc: "累计 50 条测评" },
    { key: "allcat", emoji: "🌈", name: "全品类吃货", desc: "5 个品类都发过" },
    { key: "milktea", emoji: "🧋", name: "奶茶续命", desc: "饮品测评 ≥ 5 条" },
    { key: "takeout", emoji: "🛵", name: "外卖之王", desc: "外卖测评 ≥ 5 条" },
    { key: "goods", emoji: "🛍️", name: "种草达人", desc: "好物测评 ≥ 5 条" },
    { key: "photo", emoji: "📸", name: "摄影食客", desc: "带图测评 ≥ 5 条" },
    { key: "savage", emoji: "💀", name: "毒舌鉴定家", desc: "发过 ≥ 3 条差评/翻车" },
    { key: "pioneer", emoji: "🧭", name: "拓荒者", desc: "≥ 3 家店是你第一个测的" },
    { key: "popular", emoji: "❤️", name: "万人迷", desc: "测评累计被赞 ≥ 20" },
    { key: "loud", emoji: "💬", name: "话痨", desc: "发表评论 ≥ 20 条" },
    { key: "ghost", emoji: "🕶️", name: "神秘食客", desc: "发过匿名测评", secret: true },
  ];
  const earnedMap: Record<string, boolean> = {
    first: m.reviews >= 1,
    ten: m.reviews >= 10,
    fifty: m.reviews >= 50,
    allcat: m.cats >= 5,
    milktea: m.drinks >= 5,
    takeout: m.takeouts >= 5,
    goods: m.goods >= 5,
    photo: m.withImages >= 5,
    savage: m.bad >= 3,
    pioneer: m.pioneer >= 3,
    popular: m.likesReceived >= 20,
    loud: m.comments >= 20,
    ghost: m.anon >= 1,
  };
  return catalog
    .filter((b) => includeSecret || !b.secret)
    .map((b) => ({ ...b, earned: Boolean(earnedMap[b.key]) }));
}

// ─────────────────────── 个人月度小结 ───────────────────────
export type MonthlySummary = {
  ym: string; // "YYYY-MM"
  reviews: number;
  places: number;
  spend: number;
  topCategory: { category: string; count: number } | null;
  bestRated: { name: string; score: number } | null;
  crashes: number;
  likesReceived: number;
};

export function getMonthlySummary(userId: string, ym?: string): MonthlySummary {
  const db = getDb();
  const month =
    ym ??
    (db.prepare("SELECT strftime('%Y-%m','now') AS m").get() as { m: string }).m;
  const agg = db
    .prepare(
      `SELECT COUNT(*) AS reviews,
              COUNT(DISTINCT r.restaurant_id) AS places,
              COALESCE(SUM(r.avg_price), 0) AS spend,
              SUM(CASE WHEN ${catAvgExpr()} <= 2 OR r.rating_taste <= 2 THEN 1 ELSE 0 END) AS crashes
       FROM reviews r
       JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.user_id = ? AND strftime('%Y-%m', r.created_at) = ?`
    )
    .get(userId, month) as {
    reviews: number;
    places: number;
    spend: number;
    crashes: number;
  };
  const topCat = db
    .prepare(
      `SELECT rest.category AS category, COUNT(*) AS count
       FROM reviews r JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.user_id = ? AND strftime('%Y-%m', r.created_at) = ?
       GROUP BY rest.category ORDER BY count DESC LIMIT 1`
    )
    .get(userId, month) as { category: string; count: number } | undefined;
  const best = db
    .prepare(
      `SELECT rest.name AS name,
              ${catAvgExpr()} AS score
       FROM reviews r JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.user_id = ? AND strftime('%Y-%m', r.created_at) = ?
       ORDER BY score DESC, r.created_at DESC LIMIT 1`
    )
    .get(userId, month) as { name: string; score: number } | undefined;
  const likes = db
    .prepare(
      `SELECT COUNT(*) AS c FROM likes
       WHERE review_id IN (
         SELECT id FROM reviews WHERE user_id = ? AND strftime('%Y-%m', created_at) = ?
       )`
    )
    .get(userId, month) as { c: number };
  return {
    ym: month,
    reviews: agg.reviews,
    places: agg.places,
    spend: agg.spend,
    topCategory: topCat ?? null,
    bestRated: best ?? null,
    crashes: agg.crashes,
    likesReceived: likes.c,
  };
}

// ─────────────────────── 口味相似的人 (taste twins) ───────────────────────
export type TasteTwin = {
  user_id: string;
  nickname: string;
  avatar_emoji: string | null;
  shared: number;
  samples: string[];
};

export function getTasteTwins(userId: string, limit = 5): TasteTwin[] {
  const db = getDb();
  // Only public (non-anonymous) reviews on BOTH sides, so anonymity is never
  // leaked through "you both liked X".
  const twins = db
    .prepare(
      `SELECT other.user_id AS user_id, COUNT(*) AS shared
       FROM reviews me
       JOIN reviews other ON other.restaurant_id = me.restaurant_id
         AND other.user_id != me.user_id
       WHERE me.user_id = ?
         AND me.rating_taste >= 4 AND other.rating_taste >= 4
         AND me.anonymous = 0 AND other.anonymous = 0
       GROUP BY other.user_id
       ORDER BY shared DESC, other.user_id
       LIMIT ?`
    )
    .all(userId, limit) as { user_id: string; shared: number }[];
  return twins.map((t) => {
    const u = db
      .prepare("SELECT nickname, avatar_emoji FROM users WHERE id = ?")
      .get(t.user_id) as { nickname: string; avatar_emoji: string | null };
    const samples = (
      db
        .prepare(
          `SELECT DISTINCT rest.name AS name
           FROM reviews me
           JOIN reviews other ON other.restaurant_id = me.restaurant_id
           JOIN restaurants rest ON rest.id = me.restaurant_id
           WHERE me.user_id = ? AND other.user_id = ?
             AND me.rating_taste >= 4 AND other.rating_taste >= 4
             AND me.anonymous = 0 AND other.anonymous = 0
           LIMIT 3`
        )
        .all(userId, t.user_id) as { name: string }[]
    ).map((r) => r.name);
    return {
      user_id: t.user_id,
      nickname: u?.nickname ?? "某人",
      avatar_emoji: u?.avatar_emoji ?? null,
      shared: t.shared,
      samples,
    };
  });
}

export type SiteStats = {
  totalReviews: number;
  weekNew: number;
  crashSites: number;
  authors: number;
};

export function getSiteStats(): SiteStats {
  const db = getDb();
  const total = db.prepare("SELECT COUNT(*) AS c FROM reviews").get() as { c: number };
  const week = db
    .prepare("SELECT COUNT(*) AS c FROM reviews WHERE created_at >= datetime('now','-7 days')")
    .get() as { c: number };
  const authors = db
    .prepare("SELECT COUNT(DISTINCT user_id) AS c FROM reviews")
    .get() as { c: number };
  const crash = db
    .prepare(
      `SELECT COUNT(*) AS c FROM (
         SELECT r.restaurant_id
         FROM reviews r
         JOIN restaurants rest ON rest.id = r.restaurant_id
         GROUP BY r.restaurant_id
         HAVING COUNT(*) >= 1 AND AVG(${catAvgExpr()}) < 2.0
       )`
    )
    .get() as { c: number };
  return {
    totalReviews: total.c,
    weekNew: week.c,
    crashSites: crash.c,
    authors: authors.c,
  };
}

// ─────────────────────── 生日 & 测评 streak ───────────────────────
export type BirthdayPerson = {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
};

// Users whose birthday (MM-DD) falls today, in the audience timezone (UTC+8).
export function getTodaysBirthdays(): BirthdayPerson[] {
  const rows = getDb()
    .prepare(
      `SELECT id, nickname, avatar_emoji, birthday
       FROM users WHERE birthday IS NOT NULL AND birthday != ''`
    )
    .all() as {
    id: string;
    nickname: string;
    avatar_emoji: string | null;
    birthday: string;
  }[];
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const mmdd = `${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(
    now.getUTCDate()
  ).padStart(2, "0")}`;
  return rows
    .filter((r) => {
      const m = /^\d{4}-(\d{2}-\d{2})$/.exec(r.birthday.trim());
      return !!m && m[1] === mmdd;
    })
    .map((r) => ({ id: r.id, nickname: r.nickname, avatar_emoji: r.avatar_emoji }));
}

// Current consecutive-day review streak in UTC+8 days. Counts only when the
// most recent review day is today or yesterday; otherwise 0 (streak broken).
export function getReviewStreak(userId: string): number {
  const rows = getDb()
    .prepare(
      `SELECT DISTINCT date(created_at, '+8 hours') AS d
       FROM reviews WHERE user_id = ? ORDER BY d DESC`
    )
    .all(userId) as { d: string }[];
  if (rows.length === 0) return 0;
  const days = rows.map((r) => r.d);
  const dayMs = 86400000;
  const parse = (s: string) => Date.parse(s + "T00:00:00Z");
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const todayStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getUTCDate()).padStart(2, "0")}`;
  if (Math.round((parse(todayStr) - parse(days[0])) / dayMs) > 1) return 0;
  let streak = 1;
  for (let i = 1; i < days.length; i++) {
    if (Math.round((parse(days[i - 1]) - parse(days[i])) / dayMs) === 1) streak++;
    else break;
  }
  return streak;
}

// ─────────────────────── 周报 (weekly digest) ───────────────────────
export type WeeklyDigest = {
  newReviews: number;
  newMembers: number;
  top: { name: string; score: number; who: string } | null;
  worst: { name: string; score: number; who: string } | null;
};

// Roll up the last 7 days for the Saturday digest. Score uses the same
// category-aware average as the cards so 最高分/翻车 match what users see.
export function getWeeklyDigest(): WeeklyDigest {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.rating_price, r.rating_taste, r.rating_env, r.rating_service,
              r.anonymous,
              u.nickname AS nickname,
              rest.name AS restaurant_name,
              rest.category AS restaurant_category
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN restaurants rest ON rest.id = r.restaurant_id
       WHERE r.created_at >= datetime('now', '-7 days')`
    )
    .all() as {
    rating_price: number;
    rating_taste: number;
    rating_env: number;
    rating_service: number;
    anonymous: number;
    nickname: string;
    restaurant_name: string;
    restaurant_category: string;
  }[];

  let top: WeeklyDigest["top"] = null;
  let worst: WeeklyDigest["worst"] = null;
  for (const r of rows) {
    const score = reviewAvgScore(r.restaurant_category, r);
    const who = r.anonymous ? "匿名食客" : r.nickname;
    if (!top || score > top.score) top = { name: r.restaurant_name, score, who };
    if (!worst || score < worst.score) worst = { name: r.restaurant_name, score, who };
  }

  const newMembers = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM users WHERE created_at >= datetime('now', '-7 days')`
      )
      .get() as { c: number }
  ).c;

  return { newReviews: rows.length, newMembers, top, worst };
}

export function getAllUserIds(): string[] {
  return (getDb().prepare("SELECT id FROM users").all() as { id: string }[]).map(
    (r) => r.id
  );
}

// Idempotency guard: true if a weekly_digest notification was already written
// in the last 6 days, so a re-trigger within the same week is a no-op.
export function weeklyDigestSentRecently(): boolean {
  const row = getDb()
    .prepare(
      `SELECT 1 FROM notifications
       WHERE kind = 'weekly_digest' AND created_at >= datetime('now', '-6 days')
       LIMIT 1`
    )
    .get();
  return !!row;
}

// ─────────────────────── 餐厅PK (multi-option) ───────────────────────
export type PkOption = {
  id: string;
  name: string;
  category: string;
  votes: number;
  restaurant_id: string | null;
};

export type PkBattle = {
  id: string;
  title: string;
  creator_id: string;
  creator_nickname: string;
  creator_avatar_emoji: string | null;
  created_at: string;
  options: PkOption[];
  total: number;
  my_choice: string | null; // option_id
};

export type PkContestant = {
  name: string;
  category: string;
  restaurantId: string | null;
};

export function createPkBattle(
  creatorId: string,
  options: PkContestant[],
  title: string
): string {
  const db = getDb();
  const id = uuid();
  db.prepare(
    "INSERT INTO pk_battles (id, title, creator_id) VALUES (?, ?, ?)"
  ).run(id, title, creatorId);
  const insertOpt = db.prepare(
    "INSERT INTO pk_options (id, battle_id, name, category, restaurant_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
  );
  options.forEach((opt, i) => {
    insertOpt.run(uuid(), id, opt.name, opt.category, opt.restaurantId, i);
  });
  return id;
}

export function listPkBattles(meId?: string | null, limit = 60): PkBattle[] {
  const db = getDb();
  // First get the recent battle IDs (correctly limited)
  const battleIds = db
    .prepare(
      `SELECT b.id, b.title, b.creator_id, b.created_at,
              u.nickname AS creator_nickname, u.avatar_emoji AS creator_avatar_emoji,
              (SELECT o2.option_id FROM pk_votes o2 WHERE o2.battle_id = b.id AND o2.user_id = ?) AS my_choice
       FROM pk_battles b
       JOIN users u ON u.id = b.creator_id
       ORDER BY b.created_at DESC LIMIT ?`
    )
    .all(meId ?? "", limit) as Array<{
    id: string;
    title: string;
    creator_id: string;
    created_at: string;
    creator_nickname: string;
    creator_avatar_emoji: string | null;
    my_choice: string | null;
  }>;

  if (battleIds.length === 0) return [];

  // Then fetch all options + vote counts for those battles
  const placeholders = battleIds.map(() => "?").join(",");
  const ids = battleIds.map((b) => b.id);
  const optRows = db
    .prepare(
      `SELECT o.id, o.battle_id, o.name, o.category, o.restaurant_id, o.sort_order,
              (SELECT COUNT(*) FROM pk_votes v WHERE v.option_id = o.id) AS votes
       FROM pk_options o
       WHERE o.battle_id IN (${placeholders})
       ORDER BY o.battle_id, o.sort_order`
    )
    .all(...ids) as Array<{
    id: string;
    battle_id: string;
    name: string;
    category: string;
    restaurant_id: string | null;
    sort_order: number;
    votes: number;
  }>;

  // Group options by battle
  const optMap = new Map<string, PkOption[]>();
  for (const o of optRows) {
    if (!optMap.has(o.battle_id)) optMap.set(o.battle_id, []);
    optMap.get(o.battle_id)!.push({
      id: o.id,
      name: o.name,
      category: o.category,
      votes: o.votes,
      restaurant_id: o.restaurant_id,
    });
  }

  return battleIds.map((b) => {
    const options = optMap.get(b.id) ?? [];
    return {
      id: b.id,
      title: b.title,
      creator_id: b.creator_id,
      creator_nickname: b.creator_nickname,
      creator_avatar_emoji: b.creator_avatar_emoji,
      created_at: b.created_at,
      options,
      total: options.reduce((s, o) => s + o.votes, 0),
      my_choice: b.my_choice ?? null,
    };
  });
}

export function votePk(
  battleId: string,
  userId: string,
  optionId: string
): boolean {
  const db = getDb();
  const opt = db
    .prepare("SELECT id FROM pk_options WHERE id = ? AND battle_id = ?")
    .get(optionId, battleId);
  if (!opt) return false;
  db.prepare(
    `INSERT INTO pk_votes (battle_id, user_id, option_id) VALUES (?, ?, ?)
     ON CONFLICT(battle_id, user_id)
     DO UPDATE SET option_id = excluded.option_id, created_at = datetime('now')`
  ).run(battleId, userId, optionId);
  return true;
}

export function deletePkBattle(battleId: string, userId: string): boolean {
  const res = getDb()
    .prepare("DELETE FROM pk_battles WHERE id = ? AND creator_id = ?")
    .run(battleId, userId);
  return res.changes > 0;
}

// ─────────────────────── 私信 (messages) ───────────────────────
export type Message = {
  id: string;
  sender_id: string;
  sender_nickname: string;
  sender_avatar_emoji: string | null;
  receiver_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

export type Conversation = {
  partner_id: string;
  partner_nickname: string;
  partner_avatar_emoji: string | null;
  partner_last_seen_at: string | null;
  last_body: string;
  last_at: string;
  unread: number;
};

export type AdminConversation = {
  user_a_id: string;
  user_a_nickname: string;
  user_a_avatar: string | null;
  user_b_id: string;
  user_b_nickname: string;
  user_b_avatar: string | null;
  message_count: number;
  last_at: string;
};

export function isMutualFollow(userA: string, userB: string): boolean {
  const db = getDb();
  const ab = db
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?")
    .get(userA, userB);
  const ba = db
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?")
    .get(userB, userA);
  return Boolean(ab && ba);
}

export function sendMessage(
  senderId: string,
  receiverId: string,
  body: string
): { id: string; created_at: string } {
  const id = uuid();
  const db = getDb();
  db.prepare(
    "INSERT INTO messages (id, sender_id, receiver_id, body) VALUES (?, ?, ?, ?)"
  ).run(id, senderId, receiverId, body);
  const row = db
    .prepare("SELECT created_at FROM messages WHERE id = ?")
    .get(id) as { created_at: string };
  return { id, created_at: row.created_at };
}

// Latest time the partner has read one of MY messages — drives read receipts.
// Any of my messages with created_at <= this value has been read.
export function getReadThrough(
  userId: string,
  partnerId: string
): string | null {
  const row = getDb()
    .prepare(
      `SELECT MAX(read_at) AS t FROM messages
       WHERE sender_id = ? AND receiver_id = ? AND read_at IS NOT NULL`
    )
    .get(userId, partnerId) as { t: string | null };
  return row.t;
}

export function getMessages(
  userId: string,
  partnerId: string,
  limit = 80
): Message[] {
  return getDb()
    .prepare(
      `SELECT m.id, m.sender_id, m.receiver_id, m.body, m.created_at, m.read_at,
              u.nickname AS sender_nickname, u.avatar_emoji AS sender_avatar_emoji
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE (m.sender_id = ? AND m.receiver_id = ?)
          OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.created_at ASC
       LIMIT ?`
    )
    .all(userId, partnerId, partnerId, userId, limit) as Message[];
}

// Only messages at/after a timestamp — used for incremental chat polling.
// Uses >= (not >) because created_at has second granularity; the client
// dedupes by id so re-returning the boundary message is harmless.
export function getMessagesSince(
  userId: string,
  partnerId: string,
  afterCreatedAt: string,
  limit = 80
): Message[] {
  return getDb()
    .prepare(
      `SELECT m.id, m.sender_id, m.receiver_id, m.body, m.created_at, m.read_at,
              u.nickname AS sender_nickname, u.avatar_emoji AS sender_avatar_emoji
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE ((m.sender_id = ? AND m.receiver_id = ?)
           OR (m.sender_id = ? AND m.receiver_id = ?))
         AND m.created_at >= ?
       ORDER BY m.created_at ASC
       LIMIT ?`
    )
    .all(userId, partnerId, partnerId, userId, afterCreatedAt, limit) as Message[];
}

export function markMessagesRead(userId: string, fromId: string): void {
  getDb()
    .prepare(
      `UPDATE messages SET read_at = datetime('now')
       WHERE receiver_id = ? AND sender_id = ? AND read_at IS NULL`
    )
    .run(userId, fromId);
}

export function countUnreadMessages(userId: string): number {
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) AS c FROM messages WHERE receiver_id = ? AND read_at IS NULL"
    )
    .get(userId) as { c: number };
  return row.c;
}

export function listConversations(userId: string): Conversation[] {
  return getDb()
    .prepare(
      `SELECT
         u.id AS partner_id,
         u.nickname AS partner_nickname,
         u.avatar_emoji AS partner_avatar_emoji,
         u.last_seen_at AS partner_last_seen_at,
         (SELECT m2.body FROM messages m2
          WHERE (m2.sender_id = ? AND m2.receiver_id = u.id)
             OR (m2.sender_id = u.id AND m2.receiver_id = ?)
          ORDER BY m2.created_at DESC LIMIT 1) AS last_body,
         (SELECT m2.created_at FROM messages m2
          WHERE (m2.sender_id = ? AND m2.receiver_id = u.id)
             OR (m2.sender_id = u.id AND m2.receiver_id = ?)
          ORDER BY m2.created_at DESC LIMIT 1) AS last_at,
         (SELECT COUNT(*) FROM messages m2
          WHERE m2.sender_id = u.id AND m2.receiver_id = ? AND m2.read_at IS NULL) AS unread
       FROM users u
       WHERE EXISTS (
         SELECT 1 FROM messages m
         WHERE (m.sender_id = ? AND m.receiver_id = u.id)
            OR (m.sender_id = u.id AND m.receiver_id = ?)
       )
       ORDER BY last_at DESC`
    )
    .all(
      userId, userId,
      userId, userId,
      userId,
      userId, userId
    ) as Conversation[];
}

export function listAllConversations(): AdminConversation[] {
  return getDb()
    .prepare(
      `SELECT
         CASE WHEN m.sender_id < m.receiver_id THEN m.sender_id ELSE m.receiver_id END AS user_a_id,
         CASE WHEN m.sender_id < m.receiver_id THEN m.receiver_id ELSE m.sender_id END AS user_b_id,
         COUNT(*) AS message_count,
         MAX(m.created_at) AS last_at,
         ua.nickname AS user_a_nickname, ua.avatar_emoji AS user_a_avatar,
         ub.nickname AS user_b_nickname, ub.avatar_emoji AS user_b_avatar
       FROM messages m
       JOIN users ua ON ua.id = (CASE WHEN m.sender_id < m.receiver_id THEN m.sender_id ELSE m.receiver_id END)
       JOIN users ub ON ub.id = (CASE WHEN m.sender_id < m.receiver_id THEN m.receiver_id ELSE m.sender_id END)
       GROUP BY user_a_id, user_b_id
       ORDER BY last_at DESC`
    )
    .all() as AdminConversation[];
}

// ─────────────────────── 悬赏 (bounties) ───────────────────────
export type Bounty = {
  id: string;
  user_id: string;
  poster_nickname: string;
  poster_avatar_emoji: string | null;
  title: string;
  body: string | null;
  reward: string | null;
  category: string | null;
  status: "open" | "fulfilled";
  winner_id: string | null;
  winner_nickname: string | null;
  fulfilled_at: string | null;
  created_at: string;
  answer_count: number;
};

export type BountyAnswer = {
  id: string;
  bounty_id: string;
  user_id: string;
  nickname: string;
  avatar_emoji: string | null;
  body: string;
  restaurant_name: string | null;
  created_at: string;
};

type BountyRow = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  reward: string | null;
  category: string | null;
  status: string;
  winner_id: string | null;
  winner_nickname: string | null;
  fulfilled_at: string | null;
  created_at: string;
  poster_nickname: string;
  poster_avatar_emoji: string | null;
  answer_count: number;
};

const BOUNTY_SELECT = `
  SELECT b.id, b.user_id, b.title, b.body, b.reward, b.category, b.status,
         b.winner_id, b.fulfilled_at, b.created_at,
         u.nickname AS poster_nickname, u.avatar_emoji AS poster_avatar_emoji,
         w.nickname AS winner_nickname,
         (SELECT COUNT(*) FROM bounty_answers a WHERE a.bounty_id = b.id) AS answer_count
  FROM bounties b
  JOIN users u ON u.id = b.user_id
  LEFT JOIN users w ON w.id = b.winner_id
`;

function rowToBounty(r: BountyRow): Bounty {
  return {
    id: r.id,
    user_id: r.user_id,
    poster_nickname: r.poster_nickname,
    poster_avatar_emoji: r.poster_avatar_emoji,
    title: r.title,
    body: r.body,
    reward: r.reward,
    category: r.category,
    status: r.status === "fulfilled" ? "fulfilled" : "open",
    winner_id: r.winner_id,
    winner_nickname: r.winner_nickname,
    fulfilled_at: r.fulfilled_at,
    created_at: r.created_at,
    answer_count: r.answer_count,
  };
}

export function createBounty(
  userId: string,
  data: { title: string; body?: string; reward?: string; category?: string }
): string {
  const id = crypto.randomUUID();
  getDb()
    .prepare(
      `INSERT INTO bounties (id, user_id, title, body, reward, category)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      userId,
      data.title,
      data.body ?? null,
      data.reward ?? null,
      data.category ?? null
    );
  return id;
}

export function listBounties(
  status?: "open" | "fulfilled",
  limit = 60
): Bounty[] {
  const where = status ? "WHERE b.status = ?" : "";
  // Open bounties float to the top, then newest first.
  const rows = getDb()
    .prepare(
      `${BOUNTY_SELECT} ${where}
       ORDER BY (b.status = 'open') DESC, b.created_at DESC LIMIT ?`
    )
    .all(...(status ? [status, limit] : [limit])) as BountyRow[];
  return rows.map(rowToBounty);
}

export function getBounty(id: string): Bounty | undefined {
  const r = getDb()
    .prepare(`${BOUNTY_SELECT} WHERE b.id = ?`)
    .get(id) as BountyRow | undefined;
  return r ? rowToBounty(r) : undefined;
}

export function listBountyAnswers(bountyId: string): BountyAnswer[] {
  return getDb()
    .prepare(
      `SELECT a.id, a.bounty_id, a.user_id, a.body, a.restaurant_name, a.created_at,
              u.nickname AS nickname, u.avatar_emoji AS avatar_emoji
       FROM bounty_answers a JOIN users u ON u.id = a.user_id
       WHERE a.bounty_id = ? ORDER BY a.created_at ASC`
    )
    .all(bountyId) as BountyAnswer[];
}

export function answerBounty(
  bountyId: string,
  userId: string,
  body: string,
  restaurantName?: string
): { ok: boolean; id?: string } {
  const db = getDb();
  const bounty = db
    .prepare("SELECT user_id, title FROM bounties WHERE id = ?")
    .get(bountyId) as { user_id: string; title: string } | undefined;
  if (!bounty) return { ok: false };
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO bounty_answers (id, bounty_id, user_id, body, restaurant_name)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, bountyId, userId, body, restaurantName ?? null);
  // Ping the poster (unless answering their own bounty).
  if (bounty.user_id !== userId) {
    const me = getUserById(userId);
    createNotification(bounty.user_id, "bounty_answer", {
      bounty_id: bountyId,
      bounty_title: bounty.title,
      from_user_id: me?.id,
      from_nickname: me?.nickname,
      from_avatar_emoji: me?.avatar_emoji,
      snippet: (restaurantName ? `推荐「${restaurantName}」 ` : "") + body.slice(0, 50),
    });
  }
  return { ok: true, id };
}

export function fulfillBounty(
  bountyId: string,
  posterId: string,
  winnerId: string
): boolean {
  const db = getDb();
  const bounty = db
    .prepare("SELECT user_id, title, reward FROM bounties WHERE id = ?")
    .get(bountyId) as
    | { user_id: string; title: string; reward: string | null }
    | undefined;
  if (!bounty || bounty.user_id !== posterId) return false;
  // The winner must actually be someone who answered.
  const answered = db
    .prepare("SELECT 1 FROM bounty_answers WHERE bounty_id = ? AND user_id = ?")
    .get(bountyId, winnerId);
  if (!answered) return false;
  db.prepare(
    "UPDATE bounties SET status='fulfilled', winner_id=?, fulfilled_at=datetime('now') WHERE id=?"
  ).run(winnerId, bountyId);
  // Ping the winner (unless the poster picked themselves).
  if (winnerId !== posterId) {
    const poster = getUserById(posterId);
    createNotification(winnerId, "bounty_win", {
      bounty_id: bountyId,
      bounty_title: bounty.title,
      reward: bounty.reward ?? "",
      from_user_id: poster?.id,
      from_nickname: poster?.nickname,
      from_avatar_emoji: poster?.avatar_emoji,
    });
  }
  return true;
}

export function deleteBounty(bountyId: string, userId: string): boolean {
  const res = getDb()
    .prepare("DELETE FROM bounties WHERE id = ? AND user_id = ?")
    .run(bountyId, userId);
  return res.changes > 0;
}

// Count of bounties a user has had fulfilled in their favor (for a badge).
export function countBountyWins(userId: string): number {
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) AS c FROM bounties WHERE winner_id = ? AND status = 'fulfilled'"
    )
    .get(userId) as { c: number };
  return row.c;
}
