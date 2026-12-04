import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { saveSubscription, removeSubscription } from "@/lib/push";

export const runtime = "nodejs";

const subSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = subSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  saveSubscription(session.userId, parsed.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const parsed = z
    .object({ endpoint: z.string().url() })
    .safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  removeSubscription(parsed.data.endpoint);
  return NextResponse.json({ ok: true });
}
