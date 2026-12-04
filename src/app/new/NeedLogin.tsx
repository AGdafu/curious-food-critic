"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { LoginDialog } from "@/components/LoginDialog";

export function NeedLogin() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    setOpen(true);
  }, []);
  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center">
      <p className="text-4xl mb-3">🍜</p>
      <h1 className="text-xl font-bold mb-1">先登录一下</h1>
      <p className="text-sm text-zinc-500 mb-5">
        写测评需要昵称 + 4 位 PIN，没账号会自动给你建一个
      </p>
      <button
        onClick={() => setOpen(true)}
        className="px-5 py-2 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600"
      >
        登录 / 注册
      </button>
      <p className="mt-4 text-xs text-zinc-400">
        或者{" "}
        <Link href="/foodie" className="text-amber-600">
          回首页看看大家写了啥
        </Link>
      </p>
      <LoginDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
