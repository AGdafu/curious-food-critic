import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { deleteBounty, getBounty, listBountyAnswers } from "@/lib/queries";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const bounty = getBounty(id);
  if (!bounty) {
    return NextResponse.json({ error: "悬赏不存在" }, { status: 404 });
  }
  return NextResponse.json({ bounty, answers: listBountyAnswers(id) });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await params;
  const ok = deleteBounty(id, session.userId);
  if (!ok) {
    return NextResponse.json(
      { error: "悬赏不存在或不是你发起的" },
      { status: 403 }
    );
  }
  return NextResponse.json({ ok: true });
}
