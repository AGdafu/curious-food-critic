"use client";

const GROUPS: { title: string; emojis: string[] }[] = [
  {
    title: "🍜 主食",
    emojis: ["🍔", "🌭", "🍕", "🍝", "🍜", "🍲", "🍛", "🍱", "🍣", "🍤", "🍙", "🍚", "🥟", "🥡", "🌯", "🌮", "🥪", "🥗"],
  },
  {
    title: "🍖 肉海鲜",
    emojis: ["🍖", "🍗", "🥩", "🍳", "🥓", "🦐", "🦞", "🦀", "🐟", "🦑"],
  },
  {
    title: "🥬 配菜",
    emojis: ["🥬", "🥦", "🌽", "🥕", "🥒", "🍅", "🍆", "🥔", "🫑", "🌶️", "🧄", "🧅", "🍄"],
  },
  {
    title: "🍰 甜品饮品",
    emojis: ["🍰", "🎂", "🧁", "🍮", "🍩", "🍪", "🥮", "🍡", "🍦", "🍨", "🍧", "🥤", "☕", "🍵", "🧋", "🍺", "🍷", "🍶"],
  },
  {
    title: "😋 心情",
    emojis: ["😋", "🤤", "😍", "🥰", "😭", "🤮", "😐", "😡", "🥲", "🫠", "💀", "🔥", "👑", "💯", "👍", "👎", "🤝", "🙏"],
  },
];

export function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  return (
    <div className="border border-zinc-200 rounded-lg p-2 bg-zinc-50 max-h-56 overflow-y-auto">
      {GROUPS.map((g) => (
        <div key={g.title} className="mb-2 last:mb-0">
          <p className="text-[11px] text-zinc-500 mb-1">{g.title}</p>
          <div className="flex flex-wrap gap-1">
            {g.emojis.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => onPick(e)}
                className="w-8 h-8 text-lg rounded hover:bg-amber-100 active:scale-90 transition"
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
