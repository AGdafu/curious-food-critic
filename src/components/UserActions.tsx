"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  targetId: string;
  initialFollowing: boolean;
  initialBlocked: boolean;
};

export function UserActions({ targetId, initialFollowing, initialBlocked }: Props) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [blocked, setBlocked] = useState(initialBlocked);
  const [busy, setBusy] = useState(false);

  async function toggleFollow() {
    if (busy || blocked) return;
    setBusy(true);
    const res = await fetch("/api/follows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_id: targetId }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setFollowing(Boolean(data.following));
      router.refresh();
    }
  }

  async function toggleBlock() {
    if (busy) return;
    if (!blocked) {
      const ok = confirm(
        "屏蔽这个人？\n你将看不到他/她的所有测评和评论，也会自动取消互相关注。"
      );
      if (!ok) return;
    }
    setBusy(true);
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_id: targetId }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setBlocked(Boolean(data.blocked));
      if (data.blocked) setFollowing(false);
      router.refresh();
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleFollow}
        disabled={busy || blocked}
        className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
          following
            ? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
            : "bg-amber-500 text-white hover:bg-amber-600"
        } disabled:opacity-50`}
      >
        {following ? "✓ 已关注" : "+ 关注"}
      </button>
      <button
        type="button"
        onClick={toggleBlock}
        disabled={busy}
        className={`px-3 py-1.5 rounded-full text-xs ${
          blocked
            ? "bg-red-100 text-red-700 hover:bg-red-200"
            : "text-zinc-400 hover:text-red-500"
        }`}
      >
        {blocked ? "已屏蔽" : "🙈 屏蔽"}
      </button>
    </div>
  );
}
