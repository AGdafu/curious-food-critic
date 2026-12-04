"use client";

import { useEffect, useState } from "react";

const KEY = "curious-foodie:theme";

function getInitial(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch { /* ignore */ }
  // Default to light regardless of the OS/browser dark setting; only an explicit
  // user toggle (persisted as "dark") enables dark mode.
  return "light";
}

function apply(theme: "light" | "dark") {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function ThemeToggleSetup() {
  // Runs as early as possible to avoid a flash of light theme.
  useEffect(() => {
    apply(getInitial());
  }, []);
  return null;
}

export function ThemeToggleButton() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    setTheme(getInitial());
  }, []);

  function flip() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
    apply(next);
  }

  return (
    <button
      type="button"
      onClick={flip}
      className="block w-full text-left px-3 py-2 text-sm hover:bg-zinc-100"
    >
      {theme === "dark" ? "☀️ 切到亮色" : "🌙 切到暗色"}
    </button>
  );
}
