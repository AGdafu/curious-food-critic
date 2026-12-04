import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ names: [] });
  const db = getDb();
  const rows = db
    .prepare("SELECT name FROM restaurants WHERE name LIKE ? LIMIT 8")
    .all(`%${q}%`) as { name: string }[];
  return NextResponse.json({ names: rows.map((r) => r.name) });
}
