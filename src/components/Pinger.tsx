"use client";

import { useEffect } from "react";

const PING_INTERVAL = 60_000; // 每 60 秒一次

export function Pinger({ loggedIn }: { loggedIn: boolean }) {
  useEffect(() => {
    if (!loggedIn) return;

    function ping() {
      fetch("/api/ping", { method: "POST" }).catch(() => {});
    }

    // 立刻打一次
    ping();

    // 定时心跳
    const timer = setInterval(ping, PING_INTERVAL);

    // 切回标签页时补一次（防止睡眠后误判离线）
    function onVisible() {
      if (document.visibilityState === "visible") ping();
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loggedIn]);

  return null;
}
