import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { toggleFavorite } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({ restaurant_id: z.string().min(1) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const result = toggleFavorite(session.userId, parsed.data.restaurant_id);
  return NextResponse.json(result);
}
