import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

const schema = z.object({
  birthday: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .nullable()
    .optional(),
  gender: z.string().max(20).nullable().optional(),
  bio: z.string().max(140).nullable().optional(),
  mbti: z
    .string()
    .regex(/^[A-Za-z]{4}$/)
    .or(z.literal(""))
    .nullable()
    .optional(),
  favorite_food: z.string().max(60).nullable().optional(),
  avoid_food: z.string().max(60).nullable().optional(),
  avatar_emoji: z.string().max(8).nullable().optional(),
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
  const norm = (s: string | null | undefined) =>
    s && s.trim() ? s.trim() : null;

  getDb()
    .prepare(
      `UPDATE users SET
        birthday = ?, gender = ?, bio = ?, mbti = ?,
        favorite_food = ?, avoid_food = ?, avatar_emoji = ?
       WHERE id = ?`
    )
    .run(
      norm(v.birthday),
      norm(v.gender),
      norm(v.bio),
      v.mbti ? v.mbti.toUpperCase() : null,
      norm(v.favorite_food),
      norm(v.avoid_food),
      norm(v.avatar_emoji),
      session.userId
    );

  return NextResponse.json({ ok: true });
}
