import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

const schema = z.object({ review_id: z.string() });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const { review_id } = parsed.data;
  const db = getDb();
  const existing = db
    .prepare("SELECT 1 FROM likes WHERE review_id = ? AND user_id = ?")
    .get(review_id, session.userId);
  if (existing) {
    db.prepare(
      "DELETE FROM likes WHERE review_id = ? AND user_id = ?"
    ).run(review_id, session.userId);
    return NextResponse.json({ liked: false });
  }
  db.prepare(
    "INSERT INTO likes (review_id, user_id) VALUES (?, ?)"
  ).run(review_id, session.userId);
  return NextResponse.json({ liked: true });
}
