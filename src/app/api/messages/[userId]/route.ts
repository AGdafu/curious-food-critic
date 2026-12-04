import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  getMessages,
  getMessagesSince,
  markMessagesRead,
  getReadThrough,
  getUserById,
} from "@/lib/queries";

export const runtime = "nodejs";

type Props = { params: Promise<{ userId: string }> };

// GET /api/messages/[userId]?after=<ISO> — fetch thread (or only newer messages)
// and mark the partner's messages as read.
export async function GET(req: Request, { params }: Props) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { userId: partnerId } = await params;
  markMessagesRead(session.userId, partnerId);

  const after = new URL(req.url).searchParams.get("after");
  const messages = after
    ? getMessagesSince(session.userId, partnerId, after)
    : getMessages(session.userId, partnerId);
  const readThrough = getReadThrough(session.userId, partnerId);
  const partnerLastSeen = getUserById(partnerId)?.last_seen_at ?? null;

  return NextResponse.json({ messages, readThrough, partnerLastSeen });
}
