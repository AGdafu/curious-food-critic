import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { deletePkBattle } from "@/lib/queries";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await params;
  const ok = deletePkBattle(id, session.userId);
  if (!ok) {
    return NextResponse.json(
      { error: "PK 不存在或不是你发起的" },
      { status: 403 }
    );
  }
  return NextResponse.json({ ok: true });
}
