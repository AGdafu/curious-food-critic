import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { getUserById, getMessages } from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

const ADMIN_NICKNAMES = ["AG", "大黑基金-专注长期价值投资"];

type Props = {
  params: Promise<{ a: string; b: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function AdminConvPage({ params, searchParams }: Props) {
  const session = await getSession();
  if (!ADMIN_NICKNAMES.includes(session.nickname ?? "")) redirect("/foodie");

  const { a: userAId, b: userBId } = await params;
  const { from } = await searchParams;

  const userA = getUserById(userAId);
  const userB = getUserById(userBId);
  if (!userA || !userB) notFound();

  const messages = getMessages(userAId, userBId, 200);

  // Determine "back" destination
  const backHref = from
    ? `/admin/u/${encodeURIComponent(from)}/messages`
    : "/admin";

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div>
        <Link href={backHref} className="text-sm text-zinc-400 hover:text-amber-600">
          ← 返回
        </Link>
        <div className="flex items-center gap-3 mt-2">
          <div className="flex items-center -space-x-2">
            <div className="z-10 ring-2 ring-white rounded-full">
              <Avatar emoji={userA.avatar_emoji} nickname={userA.nickname} size="md" />
            </div>
            <div className="ring-2 ring-white rounded-full">
              <Avatar emoji={userB.avatar_emoji} nickname={userB.nickname} size="md" />
            </div>
          </div>
          <div>
            <h1 className="text-lg font-bold">
              {userA.nickname}
              <span className="text-zinc-400 font-normal mx-1.5">×</span>
              {userB.nickname}
            </h1>
            <p className="text-xs text-zinc-400">{messages.length} 条消息 · 管理员只读视角</p>
          </div>
        </div>
      </div>

      {/* Messages — bubble style, read-only */}
      <div className="flex flex-col gap-3 pb-4">
        {messages.length === 0 ? (
          <p className="text-zinc-400 text-sm text-center py-10">没有消息记录</p>
        ) : (
          messages.map((m) => {
            const isA = m.sender_id === userAId;
            const sender = isA ? userA : userB;
            return (
              <div
                key={m.id}
                className={`flex items-end gap-2 ${isA ? "flex-row" : "flex-row-reverse"}`}
              >
                <div className="flex-shrink-0">
                  <Avatar emoji={sender.avatar_emoji} nickname={sender.nickname} size="sm" />
                </div>
                <div
                  className={`max-w-[72%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                    isA
                      ? "bg-amber-50 border border-amber-200 text-zinc-800 rounded-bl-sm"
                      : "bg-zinc-100 border border-zinc-200 text-zinc-800 rounded-br-sm"
                  }`}
                >
                  {m.body}
                  <div className="text-[10px] text-zinc-400 mt-1 text-right">
                    {timeAgo(m.created_at)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
