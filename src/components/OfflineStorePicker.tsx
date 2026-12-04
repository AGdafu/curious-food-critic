"use client";

import { OFFLINE_STORE_OPTIONS, type OfflineStoreKey } from "@/lib/ratings";

// 外卖专用：有无线下门店。三档拖动条（没有 / 不知道 / 有），也可直接点标签。
export function OfflineStorePicker({
  value,
  onChange,
}: {
  value: OfflineStoreKey;
  onChange: (v: OfflineStoreKey) => void;
}) {
  const idx = OFFLINE_STORE_OPTIONS.findIndex((o) => o.key === value);
  const cur = idx < 0 ? 1 : idx;
  return (
    <div>
      <input
        type="range"
        min={0}
        max={OFFLINE_STORE_OPTIONS.length - 1}
        step={1}
        value={cur}
        onChange={(e) =>
          onChange(OFFLINE_STORE_OPTIONS[Number(e.target.value)].key)
        }
        className="w-full accent-rose-500"
        aria-label="有无线下门店"
      />
      <div className="flex justify-between mt-1">
        {OFFLINE_STORE_OPTIONS.map((o, i) => (
          <button
            type="button"
            key={o.key}
            onClick={() => onChange(o.key)}
            className={`text-xs px-2 py-0.5 rounded-full transition ${
              i === cur
                ? "bg-rose-100 text-rose-700 font-medium"
                : "text-zinc-400 hover:text-zinc-600"
            }`}
          >
            {o.emoji} {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
