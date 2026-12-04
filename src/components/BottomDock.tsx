"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = {
  href: string;
  emoji: string;
  label: string;
  match: (p: string) => boolean;
};

const LEFT: Item[] = [
  { href: "/foodie", emoji: "🏠", label: "首页", match: (p) => p === "/foodie" },
  { href: "/rank", emoji: "🏅", label: "榜单", match: (p) => p.startsWith("/rank") },
  { href: "/pk", emoji: "⚔️", label: "PK", match: (p) => p.startsWith("/pk") },
];
const RIGHT: Item[] = [
  { href: "/messages", emoji: "💬", label: "私信", match: (p) => p.startsWith("/messages") },
  { href: "/bounty", emoji: "💰", label: "悬赏", match: (p) => p.startsWith("/bounty") },
  { href: "/spin", emoji: "🎯", label: "吃什么", match: (p) => p.startsWith("/spin") },
  { href: "/me", emoji: "👤", label: "我的", match: (p) => p.startsWith("/me") },
];

function Tab({ it, active }: { it: Item; active: boolean }) {
  return (
    <Link
      href={it.href}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 rounded-xl transition active:scale-95 ${
        active ? "text-amber-600" : "text-zinc-500 hover:text-zinc-700"
      }`}
    >
      <span className="text-xl leading-none">{it.emoji}</span>
      <span className="text-[10px] leading-none font-medium">{it.label}</span>
    </Link>
  );
}

export function BottomDock() {
  const pathname = usePathname();
  const onNew = pathname.startsWith("/new");
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 pointer-events-none">
      <div className="mx-auto max-w-md px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
        <div className="pointer-events-auto flex items-center justify-around gap-1 rounded-2xl border border-zinc-200 bg-white/85 backdrop-blur shadow-lg shadow-zinc-400/20 px-2">
          {LEFT.map((it) => (
            <Tab key={it.href} it={it} active={it.match(pathname)} />
          ))}
          <Link
            href="/new"
            aria-label="写测评"
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 rounded-xl transition active:scale-95 ${
              onNew ? "text-amber-600" : "text-zinc-500 hover:text-zinc-700"
            }`}
          >
            <span className="text-xl leading-none">✍️</span>
            <span className="text-[10px] leading-none font-medium">写测评</span>
          </Link>
          {RIGHT.map((it) => (
            <Tab key={it.href} it={it} active={it.match(pathname)} />
          ))}
        </div>
      </div>
    </nav>
  );
}
