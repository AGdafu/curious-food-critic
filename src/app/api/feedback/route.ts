import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, uuid, type DbFeedback } from "@/lib/db";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

const schema = z.object({
  body: z.string().trim().min(1).max(500),
  contact: z.string().trim().max(100).nullish(),
});

export async function POST(req: Request) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "无效请求" }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "内容不能为空（最多 500 字）" }, { status: 400 });
  }
  const v = parsed.data;
  const session = await getSession();
  const db = getDb();

  let nickname: string | null = null;
  if (session.userId) {
    const u = db
      .prepare("SELECT nickname FROM users WHERE id = ?")
      .get(session.userId) as { nickname: string } | undefined;
    nickname = u?.nickname ?? null;
  }

  const id = uuid();
  db.prepare(
    "INSERT INTO feedback (id, user_id, nickname, body, contact) VALUES (?, ?, ?, ?, ?)"
  ).run(id, session.userId ?? null, nickname, v.body, v.contact ?? null);

  return NextResponse.json({ ok: true });
}

export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const rows = getDb()
    .prepare(
      "SELECT id, user_id, nickname, body, contact, created_at FROM feedback ORDER BY created_at DESC LIMIT 200"
    )
    .all() as DbFeedback[];
  return NextResponse.json({ items: rows });
}
