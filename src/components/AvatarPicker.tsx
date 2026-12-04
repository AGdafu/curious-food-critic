"use client";

import { useState } from "react";

const AVATAR_GROUPS: { title: string; emojis: string[] }[] = [
  { title: "🍜 食物", emojis: ["🍜", "🍔", "🍕", "🍣", "🍱", "🍙", "🍚", "🥟", "🍡", "🥮", "🍰", "🍩", "🍪", "🍦", "🥐", "🥯"] },
  { title: "🐾 动物", emojis: ["🐱", "🐶", "🐰", "🦊", "🐼", "🐨", "🦄", "🐯", "🦁", "🐻", "🐸", "🐧", "🐤", "🐹", "🐹", "🐮"] },
  { title: "😆 表情", emojis: ["😎", "🥰", "🤤", "😋", "🤡", "😴", "🤠", "😈", "👻", "🤖", "💀", "👽", "👾", "🎃", "😇", "🥲"] },
  { title: "✨ 其他", emojis: ["🌸", "🌟", "🔥", "💎", "🌈", "☁️", "🌙", "⚡", "🍀", "🍁", "🎀", "🎵", "📷", "🎲", "🃏", "🪐"] },
];

type Props = {
  value: string | null;
  nickname?: string;
  onChange: (e: string | null) => void;
};

export function AvatarPicker({ value, nickname, onChange }: Props) {
  const [open, setOpen] = useState(false);
  // When no emoji is picked yet, show the same fallback the rest of the site
  // uses (first character of the nickname). Keeps profile/page consistent.
  const fallback = nickname ? nickname.slice(0, 1) : "🙂";
  return (
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-16 h-16 rounded-full bg-amber-100 ring-2 ring-amber-300 text-3xl flex items-center justify-center hover:scale-105 transition"
        >
          {value ?? fallback}
        </button>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="text-sm text-amber-600 hover:text-amber-700"
          >
            {open ? "收起" : "换一个"}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="text-xs text-zinc-500 hover:text-red-500"
            >
              清空
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="mt-2 border border-zinc-200 rounded-lg bg-zinc-50 p-2 max-h-64 overflow-y-auto">
          {AVATAR_GROUPS.map((g) => (
            <div key={g.title} className="mb-2 last:mb-0">
              <p className="text-[11px] text-zinc-500 mb-1">{g.title}</p>
              <div className="flex flex-wrap gap-1">
                {g.emojis.map((e, i) => (
                  <button
                    key={e + i}
                    type="button"
                    onClick={() => {
                      onChange(e);
                      setOpen(false);
                    }}
                    className={`w-9 h-9 text-xl rounded hover:bg-amber-100 active:scale-90 transition ${
                      value === e ? "bg-amber-200 ring-2 ring-amber-400" : ""
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
