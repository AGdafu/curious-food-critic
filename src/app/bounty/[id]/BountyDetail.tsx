"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { categoryMeta } from "@/lib/categories";
import type { Bounty, BountyAnswer } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { parseDbTime } from "@/lib/time";

type Props = {
  bounty: Bounty;
  initialAnswers: BountyAnswer[];
  meId: string | null;
  canPost: boolean;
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

export function BountyDetail({ bounty, initialAnswers, meId, canPost }: Props) {
  const router = useRouter();
  const [b, setB] = useState<Bounty>(bounty);
  const [answers, setAnswers] = useState<BountyAnswer[]>(initialAnswers);
  const [body, setBody] = useState("");
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const cat = b.category ? categoryMeta(b.category) : null;
  const isPoster = !!meId && meId === b.user_id;
  const open = b.status === "open";
  const iAnswered = !!meId && answers.some((a) => a.user_id === meId);

  async function reload() {
    const res = await fetch(`/api/bounty/${b.id}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      if (d.bounty) setB(d.bounty);
      setAnswers(d.answers ?? []);
    }
  }

  async function submitAnswer(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!body.trim()) return setErr("写点推荐吧");
    setBusy(true);
    const res = await fetch(`/api/bounty/${b.id}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        body: body.trim(),
        restaurant_name: place.trim() || undefined,
      }),
    });
    setBusy(false);
    if (res.ok) {
      setBody("");
      setPlace("");
      reload();
    } else {
      const d = await res.json().catch(() => ({}));
      setErr(d.error ?? "提交失败");
    }
  }

  async function fulfill(winnerId: string, nickname: string) {
    if (!confirm(`采纳 ${nickname} 的推荐？采纳后悬赏结束。`)) return;
    const res = await fetch(`/api/bounty/${b.id}/fulfill`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ winner_id: winnerId }),
    });
    if (res.ok) reload();
    else {
      const d = await res.json().catch(() => ({}));
      alert(d.error ?? "采纳失败");
    }
  }

  async function del() {
    if (!confirm("删除这个悬赏？")) return;
    const res = await fetch(`/api/bounty/${b.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/bounty");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* header */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-bold leading-snug">{b.title}</h1>
          <span
            className={`flex-shrink-0 text-[11px] px-2 py-0.5 rounded-full font-medium ${
              open ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-zinc-100 text-zinc-500"
            }`}
          >
            {open ? "悬赏中" : "已采纳"}
          </span>
        </div>
        {b.body && (
          <p className="text-sm text-zinc-600 mt-2 whitespace-pre-wrap">{b.body}</p>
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
        </div>
        <div className="flex items-center justify-between mt-3 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <Avatar emoji={b.poster_avatar_emoji} nickname={b.poster_nickname} size="sm" />
            <span>{b.poster_nickname} 发起</span>
            <span>·</span>
            <span>{timeAgo(b.created_at)}</span>
          </div>
          {isPoster && (
            <button onClick={del} className="text-red-500 hover:text-red-600">
              删除
            </button>
          )}
        </div>
        {!open && b.winner_nickname && (
          <p className="mt-3 text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2 dark:text-emerald-300 dark:bg-emerald-900/30">
            🎉 已采纳 <b>{b.winner_nickname}</b> 的推荐
            {b.reward ? `，赏金「${b.reward}」记得兑现～` : "～"}
          </p>
        )}
      </div>

      {/* answer form */}
      {canPost && open && !iAnswered && (
        <form
          onSubmit={submitAnswer}
          className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3"
        >
          <h2 className="text-sm font-bold text-zinc-700">来应征 · 推荐一家</h2>
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            maxLength={80}
            placeholder="店名 / 菜品（可选）"
            className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="为什么推荐它？地点、招牌、人均…"
            className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm resize-none"
          />
          {err && <p className="text-sm text-red-500">{err}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium disabled:opacity-50"
            >
              提交推荐
            </button>
          </div>
        </form>
      )}
      {iAnswered && open && (
        <p className="text-xs text-zinc-500 text-center">你已经应征过啦，等发起人采纳～</p>
      )}

      {/* answers */}
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-bold text-zinc-700 px-1">
          应征 {answers.length}
        </h2>
        {answers.length === 0 ? (
          <p className="text-sm text-zinc-400 px-1">还没人应征，快来抢首推～</p>
        ) : (
          answers.map((a) => {
            const won = !open && b.winner_id === a.user_id;
            return (
              <div
                key={a.id}
                className={`rounded-xl border p-3 ${
                  won
                    ? "bg-emerald-50 border-emerald-300 dark:bg-emerald-900/25 dark:border-emerald-700/60"
                    : "bg-white border-zinc-200"
                }`}
              >
                <div className="flex items-center justify-between text-xs text-zinc-500 mb-1">
                  <div className="flex items-center gap-2">
                    <Avatar emoji={a.avatar_emoji} nickname={a.nickname} size="sm" />
                    <span className="font-medium text-zinc-700">{a.nickname}</span>
                    <span>·</span>
                    <span>{timeAgo(a.created_at)}</span>
                    {won && <span className="text-emerald-600 font-medium dark:text-emerald-400">· 🎉 中选</span>}
                  </div>
                  {isPoster && open && (
                    <button
                      onClick={() => fulfill(a.user_id, a.nickname)}
                      className="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-medium hover:bg-emerald-600"
                    >
                      采纳TA
                    </button>
                  )}
                </div>
                {a.restaurant_name && (
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                    📍 {a.restaurant_name}
                  </p>
                )}
                <p className="text-sm text-zinc-700 whitespace-pre-wrap">{a.body}</p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
