import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { countUnreadMessages, countUnreadNotifications } from "@/lib/queries";

export const runtime = "nodejs";

// GET /api/unread — lightweight unread counts for live badge updates
export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ messages: 0, notifications: 0 });
  }
  return NextResponse.json({
    messages: countUnreadMessages(session.userId),
    notifications: countUnreadNotifications(session.userId),
  });
}
