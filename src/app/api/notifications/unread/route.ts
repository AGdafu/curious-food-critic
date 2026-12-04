import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { countUnreadNotifications } from "@/lib/queries";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session.userId) return NextResponse.json({ unread: 0 });
  return NextResponse.json({ unread: countUnreadNotifications(session.userId) });
}
