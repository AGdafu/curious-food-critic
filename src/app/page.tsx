import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "好奇",
  description: "好奇 · 同学小圈的入口",
};

export default function Portal() {
  return (
    <main className="relative min-h-dvh flex flex-col items-center justify-center gap-10 px-6 py-16 bg-gradient-to-b from-amber-50 via-white to-violet-50 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900">
      <header className="text-center">
        <div className="text-5xl mb-3">🧭</div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-800 dark:text-zinc-100">
          好奇
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          同学小圈 · 想去哪儿？
        </p>
      </header>

      <div className="grid w-full max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
        {/* 测评家 — live. Plain <a> (full nav) so the root layout re-renders WITH chrome. */}
        <a
          href="/foodie"
          className="group relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-100 to-orange-50 p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl active:scale-[0.98] dark:border-amber-900/40 dark:from-amber-950/40 dark:to-orange-950/20"
        >
          <div className="mb-4 text-5xl">🍜</div>
          <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">
            好奇测评家
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-amber-800/70 dark:text-amber-300/60">
            饭店 · 外卖 · 饮品 · 好物，同学们的真实测评
          </p>
          <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-300">
            进入
            <span className="transition group-hover:translate-x-1">→</span>
          </span>
        </a>

        {/* 游乐场 — live. 好奇游戏厅 runs as its own process on 127.0.0.1:3002
            (basePath /arcade); foodie's next.config rewrites /arcade/* to it.
            Plain <a> = full navigation across the proxy boundary. */}
        <a
          href="/arcade"
          className="group relative overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-100 to-fuchsia-50 p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl active:scale-[0.98] dark:border-violet-900/40 dark:from-violet-950/40 dark:to-fuchsia-950/20"
        >
          <span className="absolute right-4 top-4 rounded-full bg-violet-600/10 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:bg-violet-400/10 dark:text-violet-300">
            新上线
          </span>
          <div className="mb-4 text-5xl">🎮</div>
          <h2 className="text-xl font-bold text-violet-900 dark:text-violet-200">
            好奇游乐场
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-violet-800/70 dark:text-violet-300/60">
            小游戏 · 娱乐区，来玩两局放松一下
          </p>
          <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-violet-700 dark:text-violet-300">
            进入
            <span className="transition group-hover:translate-x-1">→</span>
          </span>
        </a>
      </div>

      <footer className="text-xs text-zinc-400 dark:text-zinc-600">
        好奇 · 同学小圈
      </footer>
    </main>
  );
}
