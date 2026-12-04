import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import {
  sendMessage,
  listConversations,
  getUserById,
} from "@/lib/queries";
import { sendPushToUser } from "@/lib/push";

export const runtime = "nodejs";

const sendSchema = z.object({
  receiver_id: z.string().min(1),
  body: z.string().min(1).max(2000),
});

// GET /api/messages — list conversations
export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const convos = listConversations(session.userId);
  return NextResponse.json({ conversations: convos });
}

// POST /api/messages — send a message
export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = sendSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const { receiver_id, body } = parsed.data;
  if (receiver_id === session.userId) {
    return NextResponse.json({ error: "不能给自己发消息" }, { status: 400 });
  }
  // Anyone can message anyone from their profile — no mutual-follow required.
  const receiver = getUserById(receiver_id);
  if (!receiver) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }
  const text = body.trim();
  const { id, created_at } = sendMessage(session.userId, receiver_id, text);

  // Best-effort PWA push so the recipient is pinged even when off-site.
  const me = getUserById(session.userId);
  if (me) {
    void sendPushToUser(receiver_id, {
      title: `💬 ${me.nickname}`,
      body: text.length > 60 ? text.slice(0, 60) + "…" : text,
      url: `/messages/${me.id}`,
    });
  }

  return NextResponse.json({ id, created_at });
}
