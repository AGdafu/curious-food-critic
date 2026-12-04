"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORIES, categoryMeta } from "@/lib/categories";
import type { Bounty } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { parseDbTime } from "@/lib/time";

type Props = {
  initialBounties: Bounty[];
  canPost: boolean;
  meId: string | null;
};

function timeAgo(iso: string): string {
  const diff = Date.now() - parseDbTime(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}天前`;
  return parseDbTime(iso).toLocaleDateString("zh-CN");
}

export function BountyBoard({ initialBounties, canPost, meId }: Props) {
  const router = useRouter();
  const [bounties, setBounties] = useState<Bounty[]>(initialBounties);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [reward, setReward] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "fulfilled">("all");

  async function reload() {
    const res = await fetch("/api/bounty", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setBounties(d.bounties ?? []);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!title.trim()) return setErr("标题填一下");
    setBusy(true);
    const res = await fetch("/api/bounty", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        body: body.trim() || undefined,
        reward: reward.trim() || undefined,
        category: category || undefined,
      }),
    });
    setBusy(false);
    if (res.ok) {
      setTitle("");
      setBody("");
      setReward("");
      setCategory("");
      setShowCreate(false);
      reload();
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      setErr(d.error ?? "发布失败");
    }
  }

  const shown = bounties.filter((b) =>
    filter === "all" ? true : b.status === filter
  );

  return (
    <div className="flex flex-col gap-4">
      {canPost && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-white font-medium hover:bg-amber-600"
            >
              ＋ 发个悬赏
            </button>
          ) : (
            <form onSubmit={create} className="flex flex-col gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="求什么？比如「求学校附近便宜好吃的brunch」"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="补充要求（可选）：预算、口味、忌口、地点…"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm resize-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  maxLength={40}
                  placeholder="赏金（可选）如「请喝奶茶」"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-zinc-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="">不限类型</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.emoji} {c.label}
                    </option>
                  ))}
                </select>
              </div>
              {err && <p className="text-sm text-red-500">{err}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setErr("");
                  }}
                  className="px-4 py-1.5 rounded-full text-zinc-600 hover:bg-zinc-100 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium disabled:opacity-50"
                >
                  发布
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* filter */}
      <div className="flex gap-2 text-sm">
        {(["all", "open", "fulfilled"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-full border transition ${
              filter === f
                ? "bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-900/40 dark:border-amber-600 dark:text-amber-200"
                : "bg-white border-zinc-200 text-zinc-500 hover:border-amber-300"
            }`}
          >
            {f === "all" ? "全部" : f === "open" ? "悬赏中" : "已采纳"}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">🎯</p>
          <p>
            还没有悬赏。{canPost ? "发第一个吧！" : "登录后可以发悬赏。"}
          </p>
        </div>
      ) : (
        shown.map((b) => (
          <BountyCard key={b.id} bounty={b} mine={!!meId && meId === b.user_id} />
        ))
      )}
    </div>
  );
}

function BountyCard({ bounty: b, mine }: { bounty: Bounty; mine: boolean }) {
  const cat = b.category ? categoryMeta(b.category) : null;
  const open = b.status === "open";
  return (
    <Link
      href={`/bounty/${b.id}`}
      className="block bg-white rounded-2xl border border-zinc-200 p-4 hover:-translate-y-0.5 hover:shadow-md transition"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base font-bold leading-snug">{b.title}</h2>
        <span
          className={`flex-shrink-0 text-[11px] px-2 py-0.5 rounded-full font-medium ${
            open
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
              : "bg-zinc-100 text-zinc-500"
          }`}
        >
          {open ? "悬赏中" : "已采纳"}
        </span>
      </div>
      {b.body && (
        <p className="text-sm text-zinc-600 mt-1 line-clamp-2">{b.body}</p>
      )}
      <div className="flex items-center flex-wrap gap-2 mt-3 text-xs">
        {b.reward && (
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/50">
            🏆 {b.reward}
          </span>
        )}
        {cat && (
          <span className="px-2 py-0.5 rounded-full bg-zinc-50 text-zinc-600 border border-zinc-200">
            {cat.emoji} {cat.label}
          </span>
        )}
        <span className="text-zinc-400">💬 {b.answer_count} 应征</span>
      </div>
      <div className="flex items-center gap-2 mt-3 text-xs text-zinc-400">
        <Avatar emoji={b.poster_avatar_emoji} nickname={b.poster_nickname} size="sm" />
        <span>{b.poster_nickname}</span>
        <span>·</span>
        <span>{timeAgo(b.created_at)}</span>
        {mine && <span className="text-amber-600 dark:text-amber-400">· 我发的</span>}
        {!open && b.winner_nickname && (
          <span className="text-emerald-600 dark:text-emerald-400">· 🎉 {b.winner_nickname} 中选</span>
        )}
      </div>
    </Link>
  );
}
