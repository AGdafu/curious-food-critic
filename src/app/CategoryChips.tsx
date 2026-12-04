"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition, useState, useEffect } from "react";
import { CATEGORIES, type CategoryKey } from "@/lib/categories";

type Props = { active: CategoryKey | null; basePath?: string };

export function CategoryChips({ active, basePath = "/foodie" }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [optimistic, setOptimistic] = useState<CategoryKey | null>(active);
  const [pending, startTransition] = useTransition();

  // If the prop changes (server re-render), reconcile our local optimistic state
  useEffect(() => setOptimistic(active), [active]);

  function go(key: CategoryKey | null) {
    if (key === optimistic) return;
    setOptimistic(key);
    const next = new URLSearchParams(params.toString());
    if (key) next.set("cat", key);
    else next.delete("cat");
    // 品种 is scoped to a category; reset it whenever the category changes
    next.delete("type");
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    });
  }

  const allActive = optimistic === null;

  return (
    <div className="flex gap-2 overflow-x-auto -mx-1 px-1 py-1.5">
      <button
        type="button"
        onClick={() => go(null)}
        className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition active:scale-95 ${
          allActive
            ? "bg-zinc-200 text-zinc-900 border-zinc-400 ring-2 ring-zinc-300"
            : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-400"
        } ${pending && allActive ? "opacity-80" : ""}`}
      >
        ✦ 全部
      </button>
      {CATEGORIES.map((c) => {
        const isActive = optimistic === c.key;
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => go(c.key)}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition active:scale-95 ${
              isActive
                ? `${c.activeBg} ${c.activeText} ${c.activeBorder} ring-2 ${c.activeRing}`
                : `${c.restBg} ${c.restText} ${c.restBorder} ${c.hoverBorder}`
            } ${pending && isActive ? "opacity-80" : ""}`}
          >
            {c.emoji} {c.short}
          </button>
        );
      })}
    </div>
  );
}
