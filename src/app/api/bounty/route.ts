import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { createBounty, listBounties } from "@/lib/queries";

export const runtime = "nodejs";

const createSchema = z.object({
  title: z.string().trim().min(1).max(60),
  body: z.string().trim().max(500).optional(),
  reward: z.string().trim().max(40).optional(),
  category: z.string().trim().max(20).optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status");
  const status =
    statusParam === "open" || statusParam === "fulfilled" ? statusParam : undefined;
  return NextResponse.json({ bounties: listBounties(status) });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "标题填一下（1–60 字）" }, { status: 400 });
  }
  const { title, body, reward, category } = parsed.data;
  const id = createBounty(session.userId, {
    title,
    body: body || undefined,
    reward: reward || undefined,
    category: category || undefined,
  });
  return NextResponse.json({ ok: true, id });
}
