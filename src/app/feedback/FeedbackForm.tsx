"use client";

import { useState } from "react";

export function FeedbackForm({ loggedIn }: { loggedIn: boolean }) {
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !body.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: body.trim(), contact: contact.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "提交失败");
        return;
      }
      setDone(true);
    } catch {
      setError("网络错误，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
        <p className="text-2xl mb-2">谢谢你！</p>
        <p className="text-sm text-zinc-600">你的意见已收到，我会认真看的。</p>
        <button
          type="button"
          onClick={() => { setDone(false); setBody(""); setContact(""); }}
          className="mt-4 text-sm text-amber-600 hover:text-amber-700"
        >
          再提一条
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <label className="block text-sm font-medium mb-1">
          你的建议 / 吐槽 / 想法
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, 500))}
          rows={5}
          maxLength={500}
          placeholder="想说什么都行——比如希望加什么功能、哪里用起来别扭、发现了 bug……"
          className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none text-sm"
        />
        <p className="text-xs text-zinc-400 mt-1 text-right">{body.length}/500</p>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">
          联系方式
          <span className="text-xs text-zinc-400 ml-2">（可选 · 方便我反馈给你）</span>
        </label>
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value.slice(0, 100))}
          maxLength={100}
          placeholder="微信 / QQ / 邮箱，随便写一个，也可以不填"
          className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
        />
      </div>
      {!loggedIn && (
        <p className="text-xs text-zinc-500 bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2">
          你现在没有登录，意见会以匿名方式提交。登录后提交会附上你的昵称。
        </p>
      )}
      {error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
      )}
      <button
        type="submit"
        disabled={submitting || !body.trim()}
        className="py-3 rounded-2xl bg-amber-500 text-white font-bold text-base hover:bg-amber-600 disabled:opacity-50"
      >
        {submitting ? "提交中..." : "提交意见"}
      </button>
    </form>
  );
}
