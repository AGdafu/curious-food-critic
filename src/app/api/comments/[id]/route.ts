import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

const patchSchema = z.object({ body: z.string().trim().min(1).max(500) });

async function checkOwnership(id: string, userId: string) {
  const row = getDb()
    .prepare("SELECT user_id FROM comments WHERE id = ?")
    .get(id) as { user_id: string } | undefined;
  if (!row) return "not_found" as const;
  if (row.user_id !== userId) return "forbidden" as const;
  return "ok" as const;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await params;
  const check = await checkOwnership(id, session.userId);
  if (check === "not_found")
    return NextResponse.json({ error: "评论不存在" }, { status: 404 });
  if (check === "forbidden")
    return NextResponse.json({ error: "不是你的评论" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  getDb()
    .prepare("UPDATE comments SET body = ?, updated_at = datetime('now') WHERE id = ?")
    .run(parsed.data.body, id);
  return NextResponse.json({ ok: true });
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
  const check = await checkOwnership(id, session.userId);
  if (check === "not_found")
    return NextResponse.json({ error: "评论不存在" }, { status: 404 });
  if (check === "forbidden")
    return NextResponse.json({ error: "不是你的评论" }, { status: 403 });

  getDb().prepare("DELETE FROM comments WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
