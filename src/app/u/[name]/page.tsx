import { notFound } from "next/navigation";
import Link from "next/link";
import { ReviewCard } from "@/components/ReviewCard";
import { Avatar } from "@/components/Avatar";
import { OnlineDot } from "@/components/OnlineDot";
import { UserActions } from "@/components/UserActions";
import { isOnline } from "@/lib/online";
import {
  getUserByNickname,
  listReviewsByUser,
  countFollowers,
  countFollowing,
  isFollowing,
  isBlocked,
  getEatenMap,
  getBadges,
  getMonthlySummary,
  getTasteTwins,
  getReviewStreak,
  type Badge,
  type MonthlySummary,
  type TasteTwin,
} from "@/lib/queries";
import { getSession } from "@/lib/session";
import { calcAge } from "@/lib/age";
import { CATEGORY_KEYS, categoryMeta } from "@/lib/categories";

export const dynamic = "force-dynamic";

const ADMIN_NICKNAMES = ["AG", "大黑基金-专注长期价值投资"];

type Props = { params: Promise<{ name: string }> };

export default async function UserPage({ params }: Props) {
  const { name } = await params;
  const nickname = decodeURIComponent(name);
  const user = getUserByNickname(nickname);
  if (!user) notFound();

  const session = await getSession();
  const meId = session.userId ?? null;
  const isSelf = meId === user.id;
  const isAdmin = ADMIN_NICKNAMES.includes(session.nickname ?? "");

  // Admin or self can see anonymous reviews
  const showAnonymous = isSelf || isAdmin;
  const reviews = listReviewsByUser(user.id, showAnonymous);
  const eaten = getEatenMap(user.id);
  const eatenByCat = new Map(eaten.map((e) => [e.category, e]));
  const totalPlaces = eaten.reduce((s, e) => s + e.restaurants, 0);
  const followers = countFollowers(user.id);
  const following = countFollowing(user.id);
  const age = calcAge(user.birthday);
  const meFollows = meId && !isSelf ? isFollowing(meId, user.id) : false;
  const meBlocks = meId && !isSelf ? isBlocked(meId, user.id) : false;
  // Anyone logged-in can DM anyone else — admins included (admin view just hides follow/block).
  const canMessage = meId && !isSelf;
  const badges = getBadges(user.id);
  const summary = getMonthlySummary(user.id);
  const twins = getTasteTwins(user.id);
  const streak = getReviewStreak(user.id);

  const tagline = [age !== null && `${age} 岁`, user.gender, user.mbti]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-5">
      {/* Profile header */}
      <section className="bg-white rounded-2xl border border-zinc-200 p-5">
        <div className="flex items-start gap-4">
          <div className="relative flex-shrink-0">
            <Avatar emoji={user.avatar_emoji} nickname={user.nickname} size="lg" />
            <OnlineDot
              lastSeen={user.last_seen_at}
              className="absolute bottom-0.5 right-0.5 w-3 h-3 ring-2 ring-white"
            />
          </div>
          <div className="flex-1">
            <p className="text-xs text-zinc-500">
              {isAdmin && !isSelf ? "🛠️ 管理员视角" : "测评家"}
            </p>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              {user.nickname}
              {isOnline(user.last_seen_at) && (
                <span className="text-xs font-normal text-green-600">● 在线</span>
              )}
            </h1>
            {tagline && <p className="text-sm text-zinc-500 mt-1">{tagline}</p>}
            <p className="text-xs text-zinc-400 mt-2">
              {reviews.length} 测评 · {followers} 粉丝 · 关注 {following}
            </p>
            {streak >= 2 && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                🔥 连续 {streak} 天测评
              </p>
            )}
            {meId && !isSelf && (
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                {!isAdmin && (
                  <UserActions
                    targetId={user.id}
                    initialFollowing={meFollows}
                    initialBlocked={meBlocks}
                  />
                )}
                {canMessage && (
                  <Link
                    href={`/messages/${encodeURIComponent(user.id)}`}
                    className="px-4 py-1.5 rounded-full text-sm font-medium bg-zinc-100 text-zinc-700 hover:bg-zinc-200 transition"
                  >
                    💬 发私信
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
        {user.bio && (
          <p className="text-sm text-zinc-700 mt-3 whitespace-pre-wrap">{user.bio}</p>
        )}
        {(user.favorite_food || user.avoid_food) && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
            {user.favorite_food && (
              <span>
                <span className="text-zinc-400">❤️ 最爱：</span>
                {user.favorite_food}
              </span>
            )}
            {user.avoid_food && (
              <span>
                <span className="text-zinc-400">🚫 不吃：</span>
                {user.avoid_food}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Monthly summary */}
      <MonthlyCard s={summary} />

      {/* Eaten map */}
      {totalPlaces > 0 && (
        <section className="bg-white rounded-2xl border border-zinc-200 p-5">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-base font-bold">🗺️ 吃过地图</h2>
            <span className="text-xs text-zinc-400">打卡 {totalPlaces} 个地方</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {CATEGORY_KEYS.map((key) => {
              const m = categoryMeta(key);
              const e = eatenByCat.get(key);
              const visited = (e?.restaurants ?? 0) > 0;
              return (
                <div
                  key={key}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-3 ${
                    visited
                      ? `${m.softBg} ${m.softText} ${m.softBorder}`
                      : "bg-zinc-50 text-zinc-300 border-zinc-100 grayscale"
                  }`}
                  title={
                    visited
                      ? `${m.label}：${e!.restaurants} 个地方 · ${e!.reviews} 条测评`
                      : `还没探索${m.label}`
                  }
                >
                  <span className="text-xl leading-none">{m.emoji}</span>
                  <span className="text-[11px] leading-none">{m.short}</span>
                  <span className="text-xs font-bold tabular-nums leading-none">
                    {e?.restaurants ?? 0}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Badges */}
      <BadgeShelf badges={badges} />

      {/* Taste twins */}
      <TwinsCard twins={twins} />

      {/* Reviews */}
      <section>
        <h2 className="text-base font-bold mb-3">
          {user.nickname} 的测评
          {reviews.length > 0 && (
            <span className="ml-2 text-sm font-normal text-zinc-400">
              共 {reviews.length} 条
            </span>
          )}
        </h2>
        {reviews.length === 0 ? (
          <p className="text-zinc-500 text-sm bg-white rounded-2xl border border-zinc-200 p-6 text-center">
            还没发过测评。
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} meId={meId} anonymousOwnerHint={isAdmin} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl bg-white/70 border border-amber-100 py-2.5">
      <span className="text-xl font-bold tabular-nums text-amber-700 leading-none">
        {value}
      </span>
      <span className="text-[11px] text-zinc-500 mt-1">{label}</span>
    </div>
  );
}

function MonthlyCard({ s }: { s: MonthlySummary }) {
  const monthNum = Number(s.ym.split("-")[1]);
  if (s.reviews === 0) {
    return (
      <section className="bg-gradient-to-br from-amber-50 to-rose-50 rounded-2xl border border-amber-200 p-5">
        <h2 className="text-base font-bold mb-1">📅 {monthNum} 月小结</h2>
        <p className="text-sm text-zinc-500">这个月还没有测评。</p>
      </section>
    );
  }
  const cat = s.topCategory ? categoryMeta(s.topCategory.category) : null;
  return (
    <section className="bg-gradient-to-br from-amber-50 to-rose-50 rounded-2xl border border-amber-200 p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-base font-bold">📅 {monthNum} 月小结</h2>
        <span className="text-xs text-zinc-400">本月战绩</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="测评" value={s.reviews} />
        <Stat label="探店" value={s.places} />
        <Stat label="花费" value={`¥${Number(s.spend).toFixed(0)}`} />
      </div>
      <div className="mt-3 flex flex-col gap-1 text-sm text-zinc-600">
        {cat && s.topCategory && (
          <p>最常吃：{cat.emoji} {cat.label}（{s.topCategory.count} 次）</p>
        )}
        {s.bestRated && (
          <p>本月最爱：⭐ {s.bestRated.name}（{s.bestRated.score.toFixed(1)} 分）</p>
        )}
        {s.crashes > 0 && <p>💀 翻车 {s.crashes} 次</p>}
        {s.likesReceived > 0 && <p>👍 收获 {s.likesReceived} 个赞</p>}
      </div>
    </section>
  );
}

function BadgeShelf({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earned).length;
  if (earned === 0) return null;
  return (
    <section className="bg-white rounded-2xl border border-zinc-200 p-5">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-base font-bold">🎖️ 徽章墙</h2>
        <span className="text-xs text-zinc-400">
          已点亮 {earned}/{badges.length}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {badges.map((b) => (
          <div
            key={b.key}
            title={b.desc}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${
              b.earned
                ? "bg-amber-50 border-amber-200"
                : "bg-zinc-50 border-zinc-100 grayscale opacity-60"
            }`}
          >
            <span className="text-2xl leading-none flex-shrink-0">{b.emoji}</span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-800 leading-tight truncate">
                {b.name}
              </p>
              <p className="text-[10px] text-zinc-400 leading-tight">{b.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function TwinsCard({ twins }: { twins: TasteTwin[] }) {
  if (twins.length === 0) return null;
  return (
    <section className="bg-white rounded-2xl border border-zinc-200 p-5">
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="text-base font-bold">👯 口味相似的人</h2>
        <span className="text-xs text-zinc-400">都给同款打了高分</span>
      </div>
      <div className="flex flex-col divide-y divide-zinc-100">
        {twins.map((t) => (
          <Link
            key={t.user_id}
            href={`/u/${encodeURIComponent(t.nickname)}`}
            className="flex items-center gap-3 py-2.5 -mx-1 px-1 rounded-lg hover:bg-zinc-50"
          >
            <Avatar emoji={t.avatar_emoji} nickname={t.nickname} size="md" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-zinc-800">{t.nickname}</p>
              <p className="text-xs text-zinc-400 truncate">
                都爱：{t.samples.join("、")}
              </p>
            </div>
            <span className="text-sm text-amber-600 font-bold flex-shrink-0">
              {t.shared} 个共同
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
