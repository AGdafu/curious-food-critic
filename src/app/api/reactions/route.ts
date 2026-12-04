import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { listReactions, createNotification, getUserById } from "@/lib/queries";

export const runtime = "nodejs";

const ALLOWED = ["👍", "❤️", "🤤", "🤝", "💀", "🔥"] as const;
type Emoji = (typeof ALLOWED)[number];

const schema = z.object({
  target_type: z.enum(["review", "comment"]),
  target_id: z.string(),
  emoji: z.enum(ALLOWED as unknown as [Emoji, ...Emoji[]]),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const { target_type, target_id, emoji } = parsed.data;
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT 1 FROM reactions
       WHERE target_type = ? AND target_id = ? AND user_id = ? AND emoji = ?`
    )
    .get(target_type, target_id, session.userId, emoji);
  if (existing) {
    db.prepare(
      `DELETE FROM reactions
       WHERE target_type = ? AND target_id = ? AND user_id = ? AND emoji = ?`
    ).run(target_type, target_id, session.userId, emoji);
  } else {
    db.prepare(
      `INSERT INTO reactions (target_type, target_id, user_id, emoji)
       VALUES (?, ?, ?, ?)`
    ).run(target_type, target_id, session.userId, emoji);
    // Notify the target's owner — only when ADDING a reaction.
    if (target_type === "review") {
      const owner = db
        .prepare("SELECT r.user_id, rest.name AS restaurant_name FROM reviews r JOIN restaurants rest ON rest.id = r.restaurant_id WHERE r.id = ?")
        .get(target_id) as { user_id: string; restaurant_name: string } | undefined;
      if (owner && owner.user_id !== session.userId) {
        const me = getUserById(session.userId);
        createNotification(owner.user_id, "reaction", {
          review_id: target_id,
          restaurant_name: owner.restaurant_name,
          emoji,
          from_user_id: me?.id,
          from_nickname: me?.nickname,
          from_avatar_emoji: me?.avatar_emoji,
        });
      }
    }
  }
  const summary = listReactions(target_type, target_id, session.userId);
  return NextResponse.json({ reactions: summary });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target_type = url.searchParams.get("target_type") as "review" | "comment" | null;
  const target_id = url.searchParams.get("target_id");
  if (!target_type || !target_id) {
    return NextResponse.json({ error: "missing target" }, { status: 400 });
  }
  const session = await getSession();
  const summary = listReactions(target_type, target_id, session.userId ?? null);
  return NextResponse.json({ reactions: summary });
}
