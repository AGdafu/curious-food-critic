import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { BottomDock } from "@/components/BottomDock";
import { ThemeToggleSetup } from "@/components/ThemeToggle";
import { Pinger } from "@/components/Pinger";
import { getSession } from "@/lib/session";
import { getUserById, countUnreadNotifications, countUnreadMessages } from "@/lib/queries";

export const metadata: Metadata = {
  title: "好奇测评所",
  description: "同学小圈子的测评空间 — 饭店、外卖、饮品、好物、实体店",
  robots: { index: false, follow: false },
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  themeColor: "#f59e0b",
  appleWebApp: {
    capable: true,
    title: "测评所",
    statusBarStyle: "default",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The portal hub ("/") renders chrome-free; every other route gets the full
  // app chrome (Nav / footer / BottomDock). The current pathname is provided by
  // the proxy (src/proxy.ts) via the x-pathname request header.
  const isHub = ((await headers()).get("x-pathname") ?? "") === "/";
  const session = isHub ? null : await getSession();
  const userId = session?.userId ?? null;
  const me = userId ? getUserById(userId) : null;
  const unread = userId ? countUnreadNotifications(userId) : 0;
  const unreadMessages = userId ? countUnreadMessages(userId) : 0;
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <head>
        {/* Apply persisted theme before first paint to avoid flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('curious-foodie:theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={isHub ? "min-h-full" : "min-h-full flex flex-col pb-24"}>
        <ThemeToggleSetup />
        {isHub ? (
          children
        ) : (
          <>
            <Pinger loggedIn={!!userId} />
            <Nav
              nickname={me?.nickname ?? session?.nickname ?? null}
              avatarEmoji={me?.avatar_emoji ?? null}
              unread={unread}
              unreadMessages={unreadMessages}
            />
            <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6">
              {children}
            </main>
            <footer className="text-center text-xs text-zinc-400 py-6">
              好奇测评所 · 同学小圈
            </footer>
            <BottomDock />
          </>
        )}
      </body>
    </html>
  );
}
