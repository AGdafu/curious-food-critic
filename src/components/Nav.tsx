"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { LoginDialog } from "./LoginDialog";
import { Avatar } from "./Avatar";
import { ThemeToggleButton } from "./ThemeToggle";
import { PushToggle } from "./PushToggle";

type Props = {
  nickname?: string | null;
  avatarEmoji?: string | null;
  unread?: number;
  unreadMessages?: number;
};

export function Nav({ nickname, avatarEmoji, unread = 0, unreadMessages = 0 }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/foodie";
  const [loginOpen, setLoginOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Live unread badges — start from server props, then poll so they update
  // without a full page navigation.
  const [notifCount, setNotifCount] = useState(unread);
  const [msgCount, setMsgCount] = useState(unreadMessages);
  useEffect(() => setNotifCount(unread), [unread]);
  useEffect(() => setMsgCount(unreadMessages), [unreadMessages]);
  useEffect(() => {
    if (!nickname) return;
    let alive = true;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/unread", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const d = await res.json();
        setNotifCount(d.notifications ?? 0);
        setMsgCount(d.messages ?? 0);
      } catch {
        // silent
      }
    }
    const timer = setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [nickname]);

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    setConfirmLogout(false);
    setMenuOpen(false);
    router.refresh();
    router.push("/foodie");
  }

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-zinc-200">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {!isHome && (
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="返回上一页"
              className="flex items-center gap-1 -ml-1 px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-700 font-medium hover:bg-zinc-200 active:scale-95 transition"
            >
              <span className="text-base leading-none">←</span>
              <span className="text-sm">返回</span>
            </button>
          )}
          <Link href="/foodie" className="flex items-center gap-2">
            <span className="text-2xl">🔍</span>
            <span className="font-bold text-lg tracking-tight hidden sm:inline">
              好奇测评所
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {nickname ? (
            <>
              <Link
                href="/search"
                aria-label="搜索"
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
              >
                🔍
              </Link>
              <Link
                href="/messages"
                aria-label="私信"
                className="relative w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
              >
                💬
                {msgCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {msgCount > 99 ? "99+" : msgCount}
                  </span>
                )}
              </Link>
              <Link
                href="/notifications"
                aria-label="通知"
                className="relative w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
              >
                🔔
                {notifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {notifCount > 99 ? "99+" : notifCount}
                  </span>
                )}
              </Link>
              <Link
                href="/feed"
                className="text-zinc-600 hover:text-amber-600 hidden sm:inline"
              >
                关注
              </Link>
              <Link
                href="/new"
                className="px-3 py-1.5 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600"
              >
                写测评
              </Link>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  onBlur={() => setTimeout(() => setMenuOpen(false), 180)}
                  className="flex items-center gap-1.5 text-zinc-700 hover:text-amber-600"
                >
                  <Avatar emoji={avatarEmoji} nickname={nickname} size="sm" />
                  <span className="hidden sm:inline">{nickname}</span>
                  <span className="text-xs text-zinc-400">▾</span>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-full mt-1 min-w-[140px] bg-white border border-zinc-200 rounded-xl shadow-lg py-1 z-40">
                    <Link
                      href="/me"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      👤 我的主页
                    </Link>
                    <Link
                      href="/messages"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      <span>💬 私信</span>
                      {msgCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                          {msgCount > 9 ? "9+" : msgCount}
                        </span>
                      )}
                    </Link>
                    {(nickname === "AG" || nickname === "大黑基金-专注长期价值投资") && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3 py-2 text-sm hover:bg-zinc-100 text-amber-700 font-medium"
                      >
                        🛠️ 后台管理
                      </Link>
                    )}
                    <Link
                      href="/saved"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      ❤️ 我想去的
                    </Link>
                    <Link
                      href="/rank"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      🏅 榜单
                    </Link>
                    <Link
                      href="/spin"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      🎯 今天吃什么
                    </Link>
                    <Link
                      href="/pk"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      ⚔️ 餐厅PK场
                    </Link>
                    <Link
                      href="/bounty"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      💰 悬赏求测评
                    </Link>
                    <Link
                      href="/feedback"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      📬 意见箱
                    </Link>
                    <Link
                      href="/notifications"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm hover:bg-zinc-100"
                    >
                      🔔 通知
                    </Link>
                    <ThemeToggleButton />
                    <PushToggle />
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setConfirmLogout(true);
                      }}
                      className="block w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      🚪 退出登录
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                href="/feedback"
                className="text-sm text-zinc-500 hover:text-amber-600"
              >
                📬 意见箱
              </Link>
              <button
                onClick={() => setLoginOpen(true)}
                className="px-3 py-1.5 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600"
              >
                登录 / 注册
              </button>
            </>
          )}
        </div>
      </div>
      <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
      {confirmLogout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
          onClick={() => setConfirmLogout(false)}
        >
          <div
            className="bg-white rounded-2xl p-5 w-[88%] max-w-xs shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-1">退出登录？</h3>
            <p className="text-sm text-zinc-500 mb-4">
              这台设备会忘记你，下次回来要重新输昵称 + PIN。
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmLogout(false)}
                className="px-4 py-1.5 rounded-full text-zinc-600 hover:bg-zinc-100 text-sm"
              >
                取消
              </button>
              <button
                onClick={logout}
                className="px-5 py-1.5 rounded-full bg-red-500 text-white text-sm font-medium hover:bg-red-600"
              >
                退出登录
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
