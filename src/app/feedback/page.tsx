import { getSession } from "@/lib/session";
import { getDb, type DbFeedback } from "@/lib/db";
import { FeedbackForm } from "./FeedbackForm";
import { formatDbDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const session = await getSession();
  const loggedIn = Boolean(session.userId);

  const items: DbFeedback[] = loggedIn
    ? (getDb()
        .prepare(
          "SELECT id, user_id, nickname, body, contact, created_at FROM feedback ORDER BY created_at DESC LIMIT 200"
        )
        .all() as DbFeedback[])
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold mb-1">意见箱</h1>
        <p className="text-sm text-zinc-500">
          好奇测评所还在建设中——有什么想要的功能、用着哪里别扭、或者发现了 bug，都可以写在这里，我会认真看的。
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 p-5">
        <FeedbackForm loggedIn={loggedIn} />
      </div>

      {loggedIn && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            大家的建议
            {items.length > 0 && (
              <span className="ml-2 text-xs text-zinc-400">{items.length} 条</span>
            )}
          </h2>
          {items.length === 0 ? (
            <p className="text-sm text-zinc-500">还没有人提建议，来第一个？</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-zinc-200 p-4"
              >
                <div className="flex items-center justify-between mb-2 text-xs text-zinc-400">
                  <span className="font-medium text-zinc-600">
                    {item.nickname ?? "匿名"}
                  </span>
                  <span>{formatDbDateTime(item.created_at)}</span>
                </div>
                <p className="text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed">
                  {item.body}
                </p>
                {item.contact && (
                  <p className="mt-2 text-xs text-zinc-400">
                    联系方式：{item.contact}
                  </p>
                )}
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
