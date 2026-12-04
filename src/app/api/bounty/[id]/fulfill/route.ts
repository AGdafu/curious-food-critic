import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { fulfillBounty } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({
  winner_id: z.string().min(1),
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
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const { id } = await params;
  const ok = fulfillBounty(id, session.userId, parsed.data.winner_id);
  if (!ok) {
    return NextResponse.json(
      { error: "只有发起人能采纳，且对方必须应征过" },
      { status: 403 }
    );
  }
  return NextResponse.json({ ok: true });
}
