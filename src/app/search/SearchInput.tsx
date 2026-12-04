"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SearchInput({ initialQ }: { initialQ: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = q.trim();
    if (!v) return;
    router.push(`/search?q=${encodeURIComponent(v)}`);
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="餐厅名 / 测评里的字..."
        autoFocus
        className="flex-1 px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
      />
      <button
        type="submit"
        className="px-5 py-2 rounded-xl bg-amber-500 text-white font-medium hover:bg-amber-600"
      >
        搜
      </button>
    </form>
  );
}
