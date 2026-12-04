import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { getDb } from "@/lib/db";
import { parseDbTime, timeAgo } from "@/lib/time";
import { RefreshButton } from "./RefreshButton";

export const dynamic = "force-dynamic";

const ADMIN_NICKNAMES = ["AG", "大黑基金-专注长期价值投资"];

type UserRow = {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  created_at: string;
  last_seen_at: string | null;
  birthday: string | null;
  gender: string | null;
  bio: string | null;
  mbti: string | null;
  favorite_food: string | null;
  avoid_food: string | null;
  review_count: number;
  comment_count: number;
  feedback_contacts: string | null; // comma-separated contacts from feedback table
};

function onlineDot(last_seen_at: string | null) {
  if (!last_seen_at) return "bg-zinc-300";
  const diff = Date.now() - parseDbTime(last_seen_at).getTime();
  if (diff < 2 * 60 * 1000) return "bg-green-500";   // 2 分钟内：在线
  if (diff < 10 * 60 * 1000) return "bg-amber-400";  // 10 分钟内：刚离开
  return "bg-zinc-300";
}

function onlineLabel(last_seen_at: string | null) {
  if (!last_seen_at) return "从未活跃";
  const diff = Date.now() - parseDbTime(last_seen_at).getTime();
  if (diff < 2 * 60 * 1000) return "在线";
  return timeAgo(last_seen_at);
}

export default async function AdminPage() {
  const session = await getSession();
  if (!ADMIN_NICKNAMES.includes(session.nickname ?? "")) redirect("/foodie");

  const db = getDb();
  const users = db
    .prepare(
      `SELECT u.id, u.nickname, u.avatar_emoji, u.created_at, u.last_seen_at,
              u.birthday, u.gender, u.bio, u.mbti, u.favorite_food, u.avoid_food,
              COUNT(DISTINCT r.id) AS review_count,
              COUNT(DISTINCT c.id) AS comment_count,
              GROUP_CONCAT(DISTINCT f.contact) AS feedback_contacts
       FROM users u
       LEFT JOIN reviews r ON r.user_id = u.id
       LEFT JOIN comments c ON c.user_id = u.id
       LEFT JOIN feedback f ON f.user_id = u.id AND f.contact IS NOT NULL AND f.contact != ''
       GROUP BY u.id
       ORDER BY
         CASE WHEN u.last_seen_at IS NULL THEN 0 ELSE 1 END DESC,
         u.last_seen_at DESC,
         u.created_at DESC`
    )
    .all() as UserRow[];

  const onlineCount = users.filter((u) => {
    if (!u.last_seen_at) return false;
    return Date.now() - parseDbTime(u.last_seen_at).getTime() < 5 * 60 * 1000;
  }).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">🛠️ 后台管理</h1>
          <p className="text-sm text-zinc-500 mt-1">
            共 {users.length} 位用户 · 当前在线 {onlineCount} 人
          </p>
        </div>
        <div className="mt-1 flex-shrink-0">
          <RefreshButton />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {users.map((u) => {
          const contacts = u.feedback_contacts
            ? u.feedback_contacts.split(",").filter(Boolean)
            : [];

          return (
            <div
              key={u.id}
              className="bg-white rounded-2xl border border-zinc-200 p-4"
            >
              {/* Header row */}
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-xl leading-none flex-shrink-0">
                  {u.avatar_emoji ?? "👤"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/u/${encodeURIComponent(u.nickname)}`}
                      className="font-bold text-base hover:text-amber-600 hover:underline underline-offset-2"
                    >
                      {u.nickname}
                    </Link>
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${onlineDot(u.last_seen_at)}`}
                    />
                    <span className="text-xs text-zinc-400">
                      {onlineLabel(u.last_seen_at)}
                    </span>
                    <Link
                      href={`/admin/u/${encodeURIComponent(u.id)}/messages`}
                      className="text-xs px-2 py-0.5 rounded-full bg-zinc-100 hover:bg-amber-100 hover:text-amber-700 text-zinc-500 transition"
                    >
                      💬 查看对话
                    </Link>
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    注册 {timeAgo(u.created_at)} · {u.review_count} 条测评 · {u.comment_count} 条评论
                  </div>
                </div>
              </div>

              {/* Detail grid */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                {u.birthday && (
                  <Row label="生日" value={u.birthday} />
                )}
                {u.gender && (
                  <Row label="性别" value={u.gender} />
                )}
                {u.mbti && (
                  <Row label="MBTI" value={u.mbti.toUpperCase()} />
                )}
                {u.favorite_food && (
                  <Row label="喜欢" value={u.favorite_food} />
                )}
                {u.avoid_food && (
                  <Row label="忌口" value={u.avoid_food} />
                )}
                {u.bio && (
                  <div className="col-span-2">
                    <Row label="简介" value={u.bio} />
                  </div>
                )}
              </div>

              {/* Contacts from feedback */}
              {contacts.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-zinc-100">
                  <span className="text-xs text-zinc-400 mr-2">意见箱留的联系方式：</span>
                  {contacts.map((c, i) => (
                    <span
                      key={i}
                      className="inline-block text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded px-2 py-0.5 mr-1"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {/* No info at all */}
              {!u.birthday && !u.gender && !u.mbti && !u.favorite_food &&
                !u.avoid_food && !u.bio && contacts.length === 0 && (
                <p className="text-xs text-zinc-400 mt-1">未填写任何资料</p>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-zinc-400 text-center pb-4">
        绿点 = 2 分钟内（当前在线）· 橙点 = 10 分钟内 · 灰点 = 更早<br />
        联系方式仅来自用户在意见箱主动留下的信息
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5 min-w-0">
      <span className="text-zinc-400 flex-shrink-0">{label}：</span>
      <span className="text-zinc-700 truncate">{value}</span>
    </div>
  );
}
