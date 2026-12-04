import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { createNotification, getUserById } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({ target_id: z.string() });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const { target_id } = parsed.data;
  if (target_id === session.userId) {
    return NextResponse.json({ error: "不能关注自己" }, { status: 400 });
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?")
    .get(session.userId, target_id);
  if (existing) {
    db.prepare(
      "DELETE FROM follows WHERE follower_id = ? AND followee_id = ?"
    ).run(session.userId, target_id);
    return NextResponse.json({ following: false });
  }
  db.prepare(
    "INSERT INTO follows (follower_id, followee_id) VALUES (?, ?)"
  ).run(session.userId, target_id);
  const me = getUserById(session.userId);
  if (me) {
    createNotification(target_id, "follow", {
      from_user_id: me.id,
      from_nickname: me.nickname,
      from_avatar_emoji: me.avatar_emoji,
    });
  }
  return NextResponse.json({ following: true });
}
