"use client";

import { useState } from "react";

const PALETTE = ["👍", "❤️", "🤤", "🤝", "💀", "🔥"];

type Reaction = { emoji: string; count: number; mine: boolean };

type Props = {
  targetType: "review" | "comment";
  targetId: string;
  initial: Reaction[];
  canReact: boolean;
};

export function ReactionBar({ targetType, targetId, initial, canReact }: Props) {
  const [reactions, setReactions] = useState<Reaction[]>(initial);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const get = (e: string) =>
    reactions.find((r) => r.emoji === e) ?? { emoji: e, count: 0, mine: false };

  async function toggle(emoji: string) {
    if (!canReact || busy) return;
    setBusy(true);
    setPickerOpen(false);
    const res = await fetch("/api/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_type: targetType, target_id: targetId, emoji }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setReactions(data.reactions ?? []);
    }
  }

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {reactions.map((r) => (
        <button
          key={r.emoji}
          type="button"
          onClick={() => toggle(r.emoji)}
          disabled={!canReact}
          className={`px-2 py-1 rounded-full text-sm transition border ${
            r.mine
              ? "bg-amber-100 border-amber-400"
              : "bg-zinc-50 border-zinc-200 hover:bg-zinc-100"
          } ${!canReact && "opacity-60 cursor-not-allowed"}`}
        >
          <span className="mr-1">{r.emoji}</span>
          <span className="text-xs text-zinc-700">{r.count}</span>
        </button>
      ))}
      {canReact && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            onBlur={() => setTimeout(() => setPickerOpen(false), 180)}
            className="px-2 py-1 rounded-full text-sm bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-500"
          >
            +
          </button>
          {pickerOpen && (
            <div className="absolute bottom-full mb-1 left-0 bg-white border border-zinc-200 rounded-xl shadow-lg p-2 flex gap-1 z-10">
              {PALETTE.map((e) => {
                const has = get(e).mine;
                return (
                  <button
                    key={e}
                    type="button"
                    onMouseDown={(ev) => {
                      ev.preventDefault();
                      toggle(e);
                    }}
                    className={`w-9 h-9 text-xl rounded hover:bg-amber-100 active:scale-90 transition ${
                      has ? "bg-amber-100 ring-2 ring-amber-400" : ""
                    }`}
                  >
                    {e}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
