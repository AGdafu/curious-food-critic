import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { getUserById, listConversations } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

const ADMIN_NICKNAMES = ["AG", "大黑基金-专注长期价值投资"];

type Props = { params: Promise<{ userId: string }> };

export default async function AdminUserMessagesPage({ params }: Props) {
  const session = await getSession();
  if (!ADMIN_NICKNAMES.includes(session.nickname ?? "")) redirect("/foodie");

  const { userId } = await params;
  const user = getUserById(userId);
  if (!user) notFound();

  const convos = listConversations(userId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/admin" className="text-sm text-zinc-400 hover:text-amber-600">
          ← 后台管理
        </Link>
        <div className="flex items-center gap-3 mt-2">
          <Avatar emoji={user.avatar_emoji} nickname={user.nickname} size="md" />
          <div>
            <h1 className="text-xl font-bold">{user.nickname} 的私信</h1>
            <p className="text-sm text-zinc-400">{convos.length} 组对话</p>
          </div>
        </div>
      </div>

      {convos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center">
          <p className="text-zinc-400 text-sm">这个用户还没有私信记录</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {convos.map((c) => (
            <Link
              key={c.partner_id}
              href={`/admin/conv/${encodeURIComponent(userId)}/${encodeURIComponent(c.partner_id)}?from=${encodeURIComponent(userId)}`}
              className="flex items-center gap-3 bg-white rounded-2xl border border-zinc-200 p-4 hover:border-amber-300 transition"
            >
              <Avatar emoji={c.partner_avatar_emoji} nickname={c.partner_nickname} size="md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-zinc-800">{c.partner_nickname}</span>
                  <span className="text-xs text-zinc-400 flex-shrink-0">{timeAgo(c.last_at)}</span>
                </div>
                <p className="text-sm text-zinc-400 truncate mt-0.5">{c.last_body}</p>
              </div>
              <span className="text-zinc-300 text-sm flex-shrink-0">›</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
