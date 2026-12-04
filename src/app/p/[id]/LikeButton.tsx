"use client";

import { useState } from "react";

type Props = {
  reviewId: string;
  initialLiked: boolean;
  initialCount: number;
  canLike: boolean;
};

export function LikeButton({
  reviewId,
  initialLiked,
  initialCount,
  canLike,
}: Props) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!canLike || busy) return;
    setBusy(true);
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    const res = await fetch("/api/likes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ review_id: reviewId }),
    });
    if (!res.ok) {
      setLiked(!next);
      setCount((c) => c + (next ? -1 : 1));
    }
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      disabled={!canLike || busy}
      className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
        liked
          ? "bg-amber-100 text-amber-700"
          : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
      } disabled:opacity-60`}
    >
      {liked ? "❤️" : "🤍"} {count}
    </button>
  );
}
