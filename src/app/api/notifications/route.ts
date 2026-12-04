import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  listNotifications,
  markAllNotificationsRead,
  countUnreadNotifications,
} from "@/lib/queries";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ notifications: [], unread: 0 });
  }
  const rows = listNotifications(session.userId, 50);
  const unread = countUnreadNotifications(session.userId);
  const notifications = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    payload: JSON.parse(r.payload),
    read: Boolean(r.read_at),
    created_at: r.created_at,
  }));
  return NextResponse.json({ notifications, unread });
}

export async function POST() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  markAllNotificationsRead(session.userId);
  return NextResponse.json({ ok: true });
}
