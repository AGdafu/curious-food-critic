"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { CATEGORIES, type CategoryKey, categoryMeta, DISH_TYPES, dishTypeMeta } from "@/lib/categories";
import type { SpinCandidate } from "@/lib/queries";

type PriceBand = { key: string; label: string; test: (p: number) => boolean };

const PRICE_BANDS: PriceBand[] = [
  { key: "low", label: "¥15 内", test: (p) => p > 0 && p <= 15 },
  { key: "mid", label: "¥16–30", test: (p) => p > 15 && p <= 30 },
  { key: "high", label: "¥31–60", test: (p) => p > 30 && p <= 60 },
  { key: "lux", label: "¥60+", test: (p) => p > 60 },
];

export function SpinWheel({ candidates }: { candidates: SpinCandidate[] }) {
  const [cat, setCat] = useState<CategoryKey | null>(null);
  const [price, setPrice] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [display, setDisplay] = useState<SpinCandidate | null>(null);
  const [result, setResult] = useState<SpinCandidate | null>(null);
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const band = price ? PRICE_BANDS.find((b) => b.key === price) : null;
  const pool = candidates.filter(
    (c) =>
      (!cat || c.category === cat) &&
      (!band || band.test(c.avgPrice)) &&
      (!dish || c.dishType === dish)
  );

  // Clean up any in-flight animation on unmount
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function spin() {
    if (spinning || pool.length === 0) return;
    setResult(null);
    setSpinning(true);
    const final = pool[Math.floor(Math.random() * pool.length)];
    const total = 1700 + Math.random() * 700;
    let delay = 55;
    let elapsed = 0;
    const tick = () => {
      setDisplay(pool[Math.floor(Math.random() * pool.length)]);
      elapsed += delay;
      if (elapsed >= total) {
        setDisplay(final);
        setResult(final);
        setSpinning(false);
        return;
      }
      delay = Math.min(delay * 1.13, 300);
      timer.current = setTimeout(tick, delay);
    };
    tick();
  }

  const shown = result ?? display;
  const shownMeta = shown ? categoryMeta(shown.category) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 py-1">
        <button
          type="button"
          onClick={() => {
            setCat(null);
            setResult(null);
          }}
          disabled={spinning}
          className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition active:scale-95 ${
            cat === null
              ? "bg-zinc-200 text-zinc-900 border-zinc-400 ring-2 ring-zinc-300"
              : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-400"
          } disabled:opacity-50`}
        >
          ✦ 随便
        </button>
        {CATEGORIES.filter(
          (c) => c.key !== "goods" && c.key !== "venue"
        ).map((c) => {
          const isActive = cat === c.key;
          const n = candidates.filter(
            (x) => x.category === c.key && (!band || band.test(x.avgPrice))
          ).length;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setCat(c.key);
                setResult(null);
              }}
              disabled={spinning || n === 0}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition active:scale-95 ${
                isActive
                  ? `${c.activeBg} ${c.activeText} ${c.activeBorder} ring-2 ${c.activeRing}`
                  : `${c.restBg} ${c.restText} ${c.restBorder} ${c.hoverBorder}`
              } disabled:opacity-40`}
            >
              {c.emoji} {c.short}
            </button>
          );
        })}
      </div>

      {/* Price filter */}
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 -mt-1">
        <button
          type="button"
          onClick={() => {
            setPrice(null);
            setResult(null);
          }}
          disabled={spinning}
          className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
            price === null
              ? "bg-zinc-200 text-zinc-900 border-zinc-400 ring-2 ring-zinc-300"
              : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-400"
          } disabled:opacity-50`}
        >
          💰 不限价
        </button>
        {PRICE_BANDS.map((b) => {
          const isActive = price === b.key;
          const n = candidates.filter(
            (x) => (!cat || x.category === cat) && b.test(x.avgPrice)
          ).length;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => {
                setPrice(b.key);
                setResult(null);
              }}
              disabled={spinning || n === 0}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
                isActive
                  ? "bg-amber-100 text-amber-900 border-amber-400 ring-2 ring-amber-300"
                  : "bg-amber-50 text-amber-700 border-amber-200 hover:border-amber-400"
              } disabled:opacity-40`}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      {/* Dish-type filter (品种) */}
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 -mt-1">
        <button
          type="button"
          onClick={() => {
            setDish(null);
            setResult(null);
          }}
          disabled={spinning}
          className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
            dish === null
              ? "bg-zinc-200 text-zinc-900 border-zinc-400 ring-2 ring-zinc-300"
              : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-400"
          } disabled:opacity-50`}
        >
          🍽️ 随便吃
        </button>
        {DISH_TYPES.filter((d) => d.key !== "other").map((d) => {
          const isActive = dish === d.key;
          const n = candidates.filter(
            (x) =>
              x.dishType === d.key &&
              (!cat || x.category === cat) &&
              (!band || band.test(x.avgPrice))
          ).length;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => {
                setDish(d.key);
                setResult(null);
              }}
              disabled={spinning || n === 0}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition active:scale-95 ${
                isActive
                  ? "bg-amber-100 text-amber-900 border-amber-400 ring-2 ring-amber-300"
                  : "bg-amber-50 text-amber-700 border-amber-200 hover:border-amber-400"
              } disabled:opacity-40`}
            >
              {d.emoji} {d.label}
            </button>
          );
        })}
      </div>

      {/* Display window */}
      <div
        className={`relative rounded-3xl border-2 p-8 min-h-[180px] flex flex-col items-center justify-center text-center transition-colors ${
          result
            ? "border-amber-400 bg-amber-50"
            : spinning
              ? "border-amber-300 bg-white"
              : "border-dashed border-zinc-300 bg-white"
        }`}
      >
        {pool.length === 0 ? (
          <p className="text-zinc-400">这个品类还没人测评过，换一个吧～</p>
        ) : shown ? (
          <>
            <span
              className={`text-5xl mb-2 inline-block ${spinning ? "animate-spin" : ""}`}
            >
              {spinning ? "🎰" : shownMeta!.emoji}
            </span>
            <span
              className={`text-2xl font-bold ${
                result ? "text-amber-700" : "text-zinc-700"
              } ${spinning ? "blur-[0.5px] opacity-80" : ""}`}
            >
              {shown.name}
            </span>
            {result && (
              <span className="mt-1 text-sm text-zinc-500">
                {shownMeta!.emoji} {shownMeta!.label}
                {shown.dishType && dishTypeMeta(shown.dishType)
                  ? ` · ${dishTypeMeta(shown.dishType)!.emoji}${dishTypeMeta(shown.dishType)!.label}`
                  : ""}
                {shown.avgPrice > 0 && ` · 人均 ¥${shown.avgPrice}`} · 就决定是你了！
              </span>
            )}
          </>
        ) : (
          <>
            <span className="text-5xl mb-2">🍽️</span>
            <span className="text-lg text-zinc-400">
              点下面的按钮，让命运帮你选
            </span>
          </>
        )}
      </div>

      {/* Action */}
      <button
        type="button"
        onClick={spin}
        disabled={spinning || pool.length === 0}
        className="w-full py-3.5 rounded-2xl bg-amber-500 text-white text-lg font-bold hover:bg-amber-600 active:scale-[0.98] transition disabled:opacity-50 disabled:active:scale-100"
      >
        {spinning ? "转动中…" : result ? "🔄 再转一次" : "🎯 开始抽签"}
      </button>

      {result && (
        <Link
          href={`/r/${encodeURIComponent(result.name)}?cat=${result.category}`}
          className="w-full py-3 rounded-2xl border border-amber-300 bg-white text-amber-700 text-center font-medium hover:bg-amber-50 transition"
        >
          去看看「{result.name}」的测评 →
        </Link>
      )}

      <p className="text-center text-xs text-zinc-400">
        共 {pool.length} 个候选 · 只抽大家测评过的地方
      </p>
    </div>
  );
}
