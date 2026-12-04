import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { votePk } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({
  battle_id: z.string().min(1),
  option_id: z.string().min(1),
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
  const ok = votePk(parsed.data.battle_id, session.userId, parsed.data.option_id);
  if (!ok) {
    return NextResponse.json({ error: "选项不存在" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
