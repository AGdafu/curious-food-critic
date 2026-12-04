"use client";

import { useRef } from "react";
import { RATING_LEVELS, type RatingValue } from "@/lib/ratings";

// Display ascending left → right: 拉完了 (1) → 夯 (5)
const STOPS = [...RATING_LEVELS].sort((a, b) => a.value - b.value);

type Props = {
  value: RatingValue | null;
  onChange: (v: RatingValue) => void;
  size?: "sm" | "md";
};

export function RatingPicker({ value, onChange }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const lastVal = useRef<RatingValue | null>(null);

  function setFromPointer(clientX: number) {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(pct * (STOPS.length - 1));
    const v = STOPS[idx].value as RatingValue;
    if (v !== lastVal.current) {
      lastVal.current = v;
      onChange(v);
    }
  }

  const activeIdx = STOPS.findIndex((s) => s.value === value);
  const active = activeIdx >= 0 ? STOPS[activeIdx] : null;
  const pctLeft = activeIdx >= 0 ? (activeIdx / (STOPS.length - 1)) * 100 : 0;

  return (
    <div className="select-none py-1">
      {/* Track + thumb */}
      <div className="relative h-2 mx-6">
        <div
          ref={trackRef}
          className="absolute inset-0 rounded-full bg-zinc-200 cursor-pointer touch-none"
          onPointerDown={(e) => {
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            dragging.current = true;
            lastVal.current = null;
            setFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (dragging.current) setFromPointer(e.clientX);
          }}
          onPointerUp={(e) => {
            dragging.current = false;
            (e.currentTarget as HTMLDivElement).releasePointerCapture(
              e.pointerId
            );
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
        />
        {/* filled portion */}
        {active && (
          <div
            className={`pointer-events-none absolute top-0 left-0 h-full rounded-full transition-[width] duration-150 ${active.color}`}
            style={{ width: `${pctLeft}%` }}
          />
        )}
        {/* stop dots */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-between">
          {STOPS.map((s, i) => (
            <div
              key={s.value}
              className={`w-1.5 h-1.5 rounded-full ${
                i <= activeIdx && active ? "bg-white/90" : "bg-zinc-400"
              }`}
            />
          ))}
        </div>
        {/* thumb */}
        {active && (
          <div
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-12 h-12 rounded-full flex flex-col items-center justify-center text-white shadow-lg ring-2 ring-offset-2 ${active.color} ${active.ring} transition-[left] duration-150`}
            style={{ left: `${pctLeft}%` }}
          >
            <span className="text-base leading-none">{active.emoji}</span>
            <span className="text-[9px] mt-0.5 font-medium leading-none">
              {active.label}
            </span>
          </div>
        )}
      </div>

      {/* Click-targets row */}
      <div className="mt-7 flex justify-between px-0">
        {STOPS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange(s.value as RatingValue)}
            className={`flex flex-col items-center gap-0.5 w-12 py-1 rounded transition ${
              value === s.value
                ? "text-zinc-900 font-semibold"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <span className="text-sm leading-none">{s.emoji}</span>
            <span className="text-[11px] leading-none">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function RatingBadge({ value }: { value: number | null | undefined }) {
  const lvl = RATING_LEVELS.find((l) => l.value === value);
  if (!lvl) return <span className="text-zinc-400 text-xs">—</span>;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${lvl.color}`}
    >
      <span>{lvl.emoji}</span>
      {lvl.label}
    </span>
  );
}
