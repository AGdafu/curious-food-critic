"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = {
  kind: "review" | "comment";
  id: string;
  onDeleted?: () => void;
};

export function OwnerMenu({ kind, id, onDeleted }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  async function doDelete() {
    if (busy) return;
    const label = kind === "review" ? "这条测评" : "这条评论";
    if (!confirm(`确定删除${label}吗？删了就找不回来了。`)) return;
    setBusy(true);
    const endpoint =
      kind === "review" ? `/api/reviews/${id}` : `/api/comments/${id}`;
    const res = await fetch(endpoint, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? "删除失败");
      return;
    }
    setOpen(false);
    if (onDeleted) onDeleted();
    else router.refresh();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="px-2 py-1 text-zinc-400 hover:text-zinc-700 rounded"
        aria-label="更多"
      >
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-20 min-w-[100px] bg-white rounded-lg shadow-lg border border-zinc-200 py-1 text-sm">
          {kind === "review" && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`/p/${id}/edit`);
              }}
              className="block w-full text-left px-3 py-1.5 hover:bg-zinc-100"
            >
              编辑
            </button>
          )}
          <button
            type="button"
            onClick={doDelete}
            disabled={busy}
            className="block w-full text-left px-3 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {busy ? "..." : "删除"}
          </button>
        </div>
      )}
    </div>
  );
}
