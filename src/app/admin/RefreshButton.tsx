"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RefreshButton() {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  function refresh() {
    setSpinning(true);
    router.refresh();
    setTimeout(() => setSpinning(false), 800);
  }

  return (
    <button
      type="button"
      onClick={refresh}
      className="text-sm px-3 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 transition active:scale-95"
    >
      <span className={spinning ? "inline-block animate-spin" : ""}>↻</span>
      {" "}刷新在线状态
    </button>
  );
}
