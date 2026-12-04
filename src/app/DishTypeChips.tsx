"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition, useState, useEffect } from "react";

// Secondary "品种" sub-filter, shown under CategoryChips when the active
// category has dish/drink types. Visually subordinate to the category chips
// (smaller, lighter) and tinted with the *active category's* own color tokens
// so it reads as a child of that category rather than a new hue. The leading
// 全部 chip uses zinc — matching the category 全部 — to clear the filter.
type ChipColors = {
  activeBg: string;
  activeText: string;
  activeBorder: string;
  activeRing: string;
  softBg: string;
  softText: string;
  softBorder: string;
  hoverBorder: string;
};

type Props = {
  active: string | null;
  options: readonly { key: string; label: string; emoji: string }[];
  colors: ChipColors;
  basePath?: string;
};

export function DishTypeChips({ active, options, colors, basePath = "/foodie" }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [optimistic, setOptimistic] = useState<string | null>(active);
  const [pending, startTransition] = useTransition();

  useEffect(() => setOptimistic(active), [active]);

  function go(key: string | null) {
    if (key === optimistic) return;
    setOptimistic(key);
    const next = new URLSearchParams(params.toString());
    if (key) next.set("type", key);
    else next.delete("type");
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    });
  }

  const allActive = optimistic === null;

  return (
    <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5">
      <button
        type="button"
        onClick={() => go(null)}
        className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
          allActive
            ? "bg-zinc-200 text-zinc-800 border-zinc-400"
            : "bg-zinc-50 border-zinc-200 text-zinc-500 hover:border-zinc-400"
        } ${pending && allActive ? "opacity-80" : ""}`}
      >
        全部
      </button>
      {options.map((o) => {
        const isActive = optimistic === o.key;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => go(o.key)}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
              isActive
                ? `${colors.activeBg} ${colors.activeText} ${colors.activeBorder} ring-1 ${colors.activeRing}`
                : `${colors.softBg} ${colors.softText} ${colors.softBorder} ${colors.hoverBorder}`
            } ${pending && isActive ? "opacity-80" : ""}`}
          >
            {o.emoji} {o.label}
          </button>
        );
      })}
    </div>
  );
}
