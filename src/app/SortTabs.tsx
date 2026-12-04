"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition, useState, useEffect } from "react";

export type SortKey = "newest" | "hot" | "best" | "worst";

// Per-tab colors — each tab gets its own hue so the active state telegraphs
// the mood of the sort: blue=fresh, red=hot, yellow=crown, black=trash.
// Static class strings so Tailwind JIT picks them up.
const TABS: {
  key: SortKey;
  label: string;
  active: string;
  rest: string;
}[] = [
  {
    key: "newest",
    label: "🆕 最新",
    active: "bg-blue-100 text-blue-900 border-blue-400 ring-2 ring-blue-300",
    rest: "bg-white text-blue-700 border-blue-200 hover:border-blue-400",
  },
  {
    key: "hot",
    label: "🔥 热议",
    active: "bg-red-100 text-red-900 border-red-400 ring-2 ring-red-300",
    rest: "bg-white text-red-700 border-red-200 hover:border-red-400",
  },
  {
    key: "best",
    label: "👑 高分",
    active:
      "bg-yellow-100 text-yellow-900 border-yellow-400 ring-2 ring-yellow-300",
    rest: "bg-white text-yellow-800 border-yellow-200 hover:border-yellow-400",
  },
  {
    key: "worst",
    label: "💀 最拉",
    // Worst inverts: solid black with white text for max "trashed" vibe.
    active: "bg-black text-white border-black ring-2 ring-zinc-400",
    rest: "bg-white text-zinc-700 border-zinc-300 hover:border-black",
  },
];

export function SortTabs({
  active,
  basePath = "/foodie",
}: {
  active: SortKey;
  basePath?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [optimistic, setOptimistic] = useState<SortKey>(active);
  const [pending, startTransition] = useTransition();

  useEffect(() => setOptimistic(active), [active]);

  function go(key: SortKey) {
    if (key === optimistic) return;
    setOptimistic(key); // paint the new selection immediately
    const next = new URLSearchParams(params.toString());
    if (key === "newest") next.delete("sort");
    else next.set("sort", key);
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    });
  }

  return (
    <div className="flex gap-2 overflow-x-auto -mx-1 px-1 py-1.5">
      {TABS.map((t) => {
        const isActive = optimistic === t.key;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => go(t.key)}
            aria-pressed={isActive}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap select-none border transition-all duration-150 active:scale-95 ${
              isActive ? t.active : t.rest
            } ${pending && isActive ? "opacity-80" : ""}`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
