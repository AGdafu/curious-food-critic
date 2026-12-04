import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import {
  getUserById,
  getMessages,
  markMessagesRead,
  getReadThrough,
} from "@/lib/queries";
import { ChatWindow } from "./ChatWindow";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ userId: string }> };

export default async function ChatPage({ params }: Props) {
  const session = await getSession();
  if (!session.userId) redirect("/foodie");

  const { userId: partnerId } = await params;
  const partner = getUserById(partnerId);
  if (!partner) notFound();

  // Mark incoming messages as read on load
  markMessagesRead(session.userId, partnerId);
  const initialMessages = getMessages(session.userId, partnerId);
  const initialReadThrough = getReadThrough(session.userId, partnerId);

  return (
    <ChatWindow
      meId={session.userId}
      partner={{ id: partner.id, nickname: partner.nickname, avatar_emoji: partner.avatar_emoji ?? null }}
      initialMessages={initialMessages}
      initialReadThrough={initialReadThrough}
      partnerLastSeen={partner.last_seen_at ?? null}
    />
  );
}
