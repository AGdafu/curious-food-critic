import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import {
  getUserById,
  listReviewsByUser,
  getEatenMap,
  getBadges,
  getMonthlySummary,
  getTasteTwins,
  type Badge,
  type MonthlySummary,
  type TasteTwin,
} from "@/lib/queries";
import { ProfileForm } from "./ProfileForm";
import { InlineCredentials } from "./InlineCredentials";
import { ReviewCard } from "@/components/ReviewCard";
import { Avatar } from "@/components/Avatar";
import { calcAge } from "@/lib/age";
import { CATEGORY_KEYS, categoryMeta } from "@/lib/categories";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const session = await getSession();
  if (!session.userId) redirect("/new");
  const user = getUserById(session.userId);
  if (!user) redirect("/new");

  const reviews = listReviewsByUser(user.id, true);
  const eaten = getEatenMap(user.id, true);
  const eatenByCat = new Map(eaten.map((e) => [e.category, e]));
  const totalPlaces = eaten.reduce((s, e) => s + e.restaurants, 0);
  const age = calcAge(user.birthday);
  const badges = getBadges(user.id, true);
  const summary = getMonthlySummary(user.id);
  const twins = getTasteTwins(user.id);

  return (
    <div className="flex flex-col gap-5">
      <section className="bg-white rounded-2xl border border-zinc-200 p-5">
        <div className="flex items-start gap-4">
          <Avatar emoji={user.avatar_emoji} nickname={user.nickname} size="lg" />
          <div className="flex-1">
            <p className="text-xs text-zinc-500">我的主页</p>
            <h1 className="text-2xl font-bold">{user.nickname}</h1>
            <p className="text-sm text-zinc-500 mt-1">
              共发布 {reviews.length} 条测评
              {age !== null && ` · ${age} 岁`}
              {user.gender && ` · ${user.gender}`}
              {user.mbti && ` · ${user.mbti}`}
            </p>
            <div className="mt-2 flex items-center gap-3 flex-wrap">
              <InlineCredentials currentNickname={user.nickname} />
            </div>
          </div>
        </div>
      </section>

      <MonthlyCard s={summary} />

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

      <BadgeShelf badges={badges} />

      <TwinsCard twins={twins} />

      <section className="bg-white rounded-2xl border border-zinc-200 p-5">
        <h2 className="text-base font-bold mb-3">编辑资料</h2>
        <ProfileForm user={user} />
      </section>

      <section>
        <h2 className="text-base font-bold mb-3">我的测评</h2>
        {reviews.length === 0 ? (
          <p className="text-zinc-500 text-sm bg-white rounded-2xl border border-zinc-200 p-6 text-center">
            还没发过测评，
            <Link href="/new" className="text-amber-600">
              去写一条
            </Link>
            。
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {reviews.map((r) => (
              <ReviewCard
                key={r.id}
                review={r}
                meId={user.id}
                anonymousOwnerHint
              />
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
        <p className="text-sm text-zinc-500">
          这个月还没动静，写一条测评开个张？
        </p>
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
          <p>
            最常吃：{cat.emoji} {cat.label}（{s.topCategory.count} 次）
          </p>
        )}
        {s.bestRated && (
          <p>
            本月最爱：⭐ {s.bestRated.name}（{s.bestRated.score.toFixed(1)} 分）
          </p>
        )}
        {s.crashes > 0 && <p>💀 翻车 {s.crashes} 次</p>}
        {s.likesReceived > 0 && <p>👍 收获 {s.likesReceived} 个赞</p>}
      </div>
    </section>
  );
}

function BadgeShelf({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earned).length;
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
  return (
    <section className="bg-white rounded-2xl border border-zinc-200 p-5">
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="text-base font-bold">👯 口味相似的人</h2>
        <span className="text-xs text-zinc-400">都给同款打了高分</span>
      </div>
      {twins.length === 0 ? (
        <p className="text-sm text-zinc-400 py-3">
          还没找到同好——多发几条高分测评，系统会帮你牵线。
        </p>
      ) : (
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
      )}
    </section>
  );
}
