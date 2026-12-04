import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function POST() {
  const session = await getSession();
  if (!session.userId) return NextResponse.json({ ok: false });
  getDb()
    .prepare("UPDATE users SET last_seen_at = datetime('now') WHERE id = ?")
    .run(session.userId);
  return NextResponse.json({ ok: true });
}
