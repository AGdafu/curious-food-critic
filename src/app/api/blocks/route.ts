import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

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
    return NextResponse.json({ error: "不能屏蔽自己" }, { status: 400 });
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?")
    .get(session.userId, target_id);
  if (existing) {
    db.prepare(
      "DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?"
    ).run(session.userId, target_id);
    return NextResponse.json({ blocked: false });
  }
  // Drop any follow relation between these two (both directions)
  db.prepare(
    "DELETE FROM follows WHERE (follower_id = ? AND followee_id = ?) OR (follower_id = ? AND followee_id = ?)"
  ).run(session.userId, target_id, target_id, session.userId);
  db.prepare(
    "INSERT INTO blocks (blocker_id, blocked_id) VALUES (?, ?)"
  ).run(session.userId, target_id);
  return NextResponse.json({ blocked: true });
}
