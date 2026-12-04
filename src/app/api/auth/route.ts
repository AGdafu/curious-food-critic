import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, uuid, type DbUser } from "@/lib/db";
import { getSession, makePinRecord, verifyPin } from "@/lib/session";

export const runtime = "nodejs";

const schema = z.object({
  nickname: z.string().trim().min(1).max(20),
  pin: z.string().regex(/^\d{4}$/),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "无效请求" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "昵称或 PIN 格式错误" }, { status: 400 });
  }
  const { nickname, pin } = parsed.data;

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM users WHERE nickname = ?")
    .get(nickname) as DbUser | undefined;

  let userId: string;
  if (existing) {
    if (!verifyPin(pin, existing.pin_hash)) {
      return NextResponse.json(
        { error: "这个昵称已被使用，PIN 不匹配" },
        { status: 401 }
      );
    }
    userId = existing.id;
  } else {
    const id = uuid();
    const pin_hash = makePinRecord(pin);
    db.prepare(
      "INSERT INTO users (id, nickname, pin_hash) VALUES (?, ?, ?)"
    ).run(id, nickname, pin_hash);
    userId = id;
  }

  const session = await getSession();
  session.userId = userId;
  session.nickname = nickname;
  await session.save();

  return NextResponse.json({ ok: true, nickname });
}
