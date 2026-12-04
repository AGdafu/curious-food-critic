import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { answerBounty } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({
  body: z.string().trim().min(1).max(500),
  restaurant_name: z.string().trim().max(80).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "写点东西再应征吧" }, { status: 400 });
  }
  const { id } = await params;
  const res = answerBounty(
    id,
    session.userId,
    parsed.data.body,
    parsed.data.restaurant_name || undefined
  );
  if (!res.ok) {
    return NextResponse.json({ error: "悬赏不存在" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id: res.id });
}
