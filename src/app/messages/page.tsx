import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { listConversations } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { AutoRefresh } from "@/components/AutoRefresh";
import { OnlineDot } from "@/components/OnlineDot";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const session = await getSession();
  if (!session.userId) redirect("/foodie");

  const convos = listConversations(session.userId);

  return (
    <div className="flex flex-col gap-4">
      <AutoRefresh seconds={5} />
      <div>
        <h1 className="text-2xl font-bold">💬 私信</h1>
        <p className="text-sm text-zinc-500 mt-1">点开任意同学的主页就能发私信</p>
      </div>

      {convos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center">
          <p className="text-zinc-400 text-sm">还没有私信对话</p>
          <p className="text-zinc-300 text-xs mt-1">去任意同学的主页，点「💬 发私信」就能开聊</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {convos.map((c) => (
            <Link
              key={c.partner_id}
              href={`/messages/${encodeURIComponent(c.partner_id)}`}
              className="flex items-center gap-3 bg-white rounded-2xl border border-zinc-200 p-4 hover:border-amber-300 transition"
            >
              <div className="relative flex-shrink-0">
                <Avatar emoji={c.partner_avatar_emoji} nickname={c.partner_nickname} size="md" />
                <OnlineDot
                  lastSeen={c.partner_last_seen_at}
                  className="absolute bottom-0 right-0 ring-2 ring-white"
                />
                {c.unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {c.unread > 9 ? "9+" : c.unread}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`font-medium ${c.unread > 0 ? "text-zinc-900" : "text-zinc-700"}`}>
                    {c.partner_nickname}
                  </span>
                  <span className="text-xs text-zinc-400 flex-shrink-0">{timeAgo(c.last_at)}</span>
                </div>
                <p className={`text-sm truncate mt-0.5 ${c.unread > 0 ? "text-zinc-700 font-medium" : "text-zinc-400"}`}>
                  {c.last_body}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
