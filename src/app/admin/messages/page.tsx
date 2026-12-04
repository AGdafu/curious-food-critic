import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { listAllConversations } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

const ADMIN_NICKNAMES = ["AG", "大黑基金-专注长期价值投资"];

export default async function AdminMessagesPage() {
  const session = await getSession();
  if (!ADMIN_NICKNAMES.includes(session.nickname ?? "")) redirect("/foodie");

  const convos = listAllConversations();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/admin" className="text-sm text-zinc-400 hover:text-amber-600">← 后台管理</Link>
        <h1 className="text-2xl font-bold mt-1">💬 全部私信</h1>
        <p className="text-sm text-zinc-500 mt-1">共 {convos.length} 组对话</p>
      </div>

      {convos.length === 0 ? (
        <p className="text-zinc-400 text-sm text-center py-10">暂无私信记录</p>
      ) : (
        <div className="flex flex-col gap-2">
          {convos.map((c) => (
            <Link
              key={`${c.user_a_id}-${c.user_b_id}`}
              href={`/admin/conv/${encodeURIComponent(c.user_a_id)}/${encodeURIComponent(c.user_b_id)}`}
              className="flex items-center gap-3 bg-white rounded-2xl border border-zinc-200 p-4 hover:border-amber-300 transition"
            >
              <div className="flex items-center -space-x-2">
                <Avatar emoji={c.user_a_avatar} nickname={c.user_a_nickname} size="sm" />
                <Avatar emoji={c.user_b_avatar} nickname={c.user_b_nickname} size="sm" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-zinc-800">
                    {c.user_a_nickname} · {c.user_b_nickname}
                  </span>
                  <span className="text-xs text-zinc-400 flex-shrink-0">{timeAgo(c.last_at)}</span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">{c.message_count} 条消息</p>
              </div>
              <span className="text-zinc-300 text-sm">›</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
