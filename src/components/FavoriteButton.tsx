"use client";

import { useState, useTransition } from "react";

type Props = {
  restaurantId: string;
  initialFavorited: boolean;
  initialCount: number;
  canAct: boolean;
};

export function FavoriteButton({
  restaurantId,
  initialFavorited,
  initialCount,
  canAct,
}: Props) {
  const [favorited, setFavorited] = useState(initialFavorited);
  const [count, setCount] = useState(initialCount);
  const [pending, startTransition] = useTransition();

  function toggle() {
    if (!canAct || pending) return;
    // Optimistic flip
    const next = !favorited;
    setFavorited(next);
    setCount((c) => c + (next ? 1 : -1));
    startTransition(async () => {
      try {
        const res = await fetch("/api/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurant_id: restaurantId }),
        });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { favorited: boolean; count: number };
        setFavorited(data.favorited);
        setCount(data.count);
      } catch {
        // Revert on failure
        setFavorited(!next);
        setCount((c) => c - (next ? 1 : -1));
      }
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!canAct || pending}
      aria-pressed={favorited}
      title={canAct ? "" : "登录后可收藏"}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition active:scale-95 disabled:opacity-60 ${
        favorited
          ? "bg-rose-50 text-rose-600 border-rose-200"
          : "bg-white text-zinc-600 border-zinc-300 hover:border-rose-300"
      }`}
    >
      <span>{favorited ? "❤️" : "🤍"}</span>
      <span>我也想去</span>
      {count > 0 && <span className="tabular-nums opacity-80">{count}</span>}
    </button>
  );
}
