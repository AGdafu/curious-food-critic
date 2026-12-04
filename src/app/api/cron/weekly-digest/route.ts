import { NextResponse } from "next/server";
import {
  getWeeklyDigest,
  getAllUserIds,
  weeklyDigestSentRecently,
  createNotification,
  type WeeklyDigest,
} from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Build the one-liner used for both the push and the in-app notification.
function buildMessage(d: WeeklyDigest): {
  title: string;
  body: string;
  url: string;
} {
  const parts: string[] = [];
  parts.push(
    `本周新增 ${d.newReviews} 条测评${
      d.newMembers ? `、新同学 ${d.newMembers} 位` : ""
    }`
  );
  if (d.top) parts.push(`👑 ${d.top.name} ⭐${d.top.score.toFixed(1)}`);
  if (d.worst && d.worst.name !== d.top?.name)
    parts.push(`💀 ${d.worst.name} ⭐${d.worst.score.toFixed(1)}`);
  return { title: "📊 本周测评所周报", body: parts.join(" · "), url: "/foodie" };
}

// Internal, secret-guarded endpoint hit by the server's own crontab.
// Sends an in-app notification to everyone + a PWA push to opted-in devices.
// Never touches the WeChat group. Guards: secret, quiet-week skip, weekly idempotency.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const url = new URL(req.url);
  const given =
    req.headers.get("x-cron-secret") ?? url.searchParams.get("key") ?? "";
  if (!secret || given !== secret) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const dry = url.searchParams.get("dry") === "1";
  const digest = getWeeklyDigest();
  const msg = buildMessage(digest);

  // Quiet week → don't ping anyone.
  if (digest.newReviews === 0 && digest.newMembers === 0) {
    return NextResponse.json({ ok: true, skipped: "no-activity", digest });
  }

  // Preview mode: compute + return, write/send nothing.
  if (dry) {
    return NextResponse.json({ ok: true, dry: true, ...msg, digest });
  }

  // Don't double-send within the same week.
  if (weeklyDigestSentRecently()) {
    return NextResponse.json({ ok: true, skipped: "already-sent-this-week" });
  }

  const payload = {
    title: msg.title,
    body: msg.body,
    url: msg.url,
    from_nickname: "测评所周报",
    from_avatar_emoji: "📊",
  };
  const ids = getAllUserIds();
  for (const id of ids) createNotification(id, "weekly_digest", payload);

  return NextResponse.json({ ok: true, sent: ids.length, ...msg });
}
