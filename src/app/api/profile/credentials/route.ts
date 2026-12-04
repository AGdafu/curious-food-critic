import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, type DbUser } from "@/lib/db";
import { getSession } from "@/lib/session";
import { makePinRecord, verifyPin } from "@/lib/session";

export const runtime = "nodejs";

const schema = z
  .object({
    current_pin: z.string().regex(/^\d{4}$/),
    new_nickname: z.string().trim().min(1).max(20).optional(),
    new_pin: z.string().regex(/^\d{4}$/).optional(),
  })
  .refine((v) => v.new_nickname || v.new_pin, {
    message: "没有要改的内容",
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
  const v = parsed.data;
  const me = getDb()
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(session.userId) as DbUser | undefined;
  if (!me) return NextResponse.json({ error: "账号不存在" }, { status: 401 });

  if (!verifyPin(v.current_pin, me.pin_hash)) {
    return NextResponse.json({ error: "当前 PIN 不正确" }, { status: 401 });
  }

  if (v.new_nickname && v.new_nickname !== me.nickname) {
    const taken = getDb()
      .prepare("SELECT 1 FROM users WHERE nickname = ? AND id != ?")
      .get(v.new_nickname, me.id);
    if (taken) {
      return NextResponse.json({ error: "这个昵称已被占" }, { status: 409 });
    }
    // Preserve the old name as an alias so existing @mentions and direct
    // /u/oldname links keep resolving to this user.
    getDb()
      .prepare(
        "INSERT OR REPLACE INTO user_aliases (alias, user_id) VALUES (?, ?)"
      )
      .run(me.nickname, me.id);
    // If new name was someone else's old alias, drop that ghost alias to
    // avoid a dead entry mapping the new live name elsewhere.
    getDb()
      .prepare("DELETE FROM user_aliases WHERE alias = ?")
      .run(v.new_nickname);
    getDb()
      .prepare("UPDATE users SET nickname = ? WHERE id = ?")
      .run(v.new_nickname, me.id);
    session.nickname = v.new_nickname;
  }
  if (v.new_pin) {
    getDb()
      .prepare("UPDATE users SET pin_hash = ? WHERE id = ?")
      .run(makePinRecord(v.new_pin), me.id);
  }
  await session.save();
  return NextResponse.json({ ok: true });
}
