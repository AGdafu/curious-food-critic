// Centralized parsing/formatting for the timestamps we store in SQLite.
//
// THE BUG THIS FIXES: `datetime('now')` writes a UTC instant as a string with a
// SPACE separator and NO timezone suffix, e.g. "2026-06-11 02:00:00". Passing
// that straight to `new Date()` makes JS read it as *local* time. On our UTC+8
// server (and phones) that shifts every timestamp 8 hours into the past — a post
// from 5 分钟前 shows up as "8 小时前". Normalize to a strict ISO-8601 UTC
// instant first: swap the space for "T" and append "Z".
//
// The "T" (not just appending "Z" to the space form) matters for iOS Safari,
// which rejects "2026-06-11 02:00:00Z" outright and returns Invalid Date.

export function parseDbTime(iso: string): Date {
  if (!iso) return new Date(NaN);
  const s = iso.trim();
  // Respect an explicit timezone if one is ever present (Z or ±HH:MM at the end).
  const hasTz = /[zZ]$/.test(s) || /[+-]\d{2}:?\d{2}$/.test(s);
  const normalized = s.replace(" ", "T") + (hasTz ? "" : "Z");
  return new Date(normalized);
}

// Relative "刚刚 / N 分钟前 / N 小时前 / N 天前", falling back to a date once it's
// older than a month.
export function timeAgo(iso: string): string {
  const t = parseDbTime(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return parseDbTime(iso).toLocaleDateString("zh-CN");
}

// Full local date+time, e.g. for a post's detail header.
export function formatDbDateTime(iso: string): string {
  const d = parseDbTime(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString("zh-CN");
}
