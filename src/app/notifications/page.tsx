import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import {
  listNotifications,
  markAllNotificationsRead,
} from "@/lib/queries";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

type Payload = Record<string, unknown>;

function renderItem(kind: string, payload: Payload) {
  const from = (payload.from_nickname as string) ?? "某人";
  const fromEmoji = (payload.from_avatar_emoji as string | null) ?? null;
  const restaurant = payload.restaurant_name as string | undefined;
  const snippet = payload.snippet as string | undefined;
  const emoji = payload.emoji as string | undefined;
  let text = "";
  let href = "/foodie";
  switch (kind) {
    case "follow":
      text = `关注了你`;
      href = `/u/${encodeURIComponent(from)}`;
      break;
    case "reaction":
      text = `${emoji ?? "👍"} 反应了你在「${restaurant ?? "餐厅"}」的测评`;
      href = `/p/${(payload.review_id as string) ?? ""}`;
      break;
    case "reply": {
      const replyReviewId = payload.review_id as string | undefined;
      text = payload.review_comment
        ? `评论了你的测评${restaurant ? `「${restaurant}」` : ""}${snippet ? `：${snippet}` : ""}`
        : `回复了你${restaurant ? `在「${restaurant}」` : ""}的评论${snippet ? `：${snippet}` : ""}`;
      href = replyReviewId
        ? `/p/${replyReviewId}`
        : restaurant
          ? `/r/${encodeURIComponent(restaurant)}`
          : "/";
      break;
    }
    case "mention":
      text = `在${restaurant ? `「${restaurant}」` : "某处"}@ 了你${snippet ? `：${snippet}` : ""}`;
      href =
        payload.target_kind === "review"
          ? `/p/${(payload.target_id as string) ?? ""}`
          : restaurant
            ? `/r/${encodeURIComponent(restaurant)}`
            : "/";
      break;
    case "bounty_answer": {
      const bt = payload.bounty_title as string | undefined;
      text = `应征了你的悬赏${bt ? `「${bt}」` : ""}${snippet ? `：${snippet}` : ""}`;
      href = `/bounty/${(payload.bounty_id as string) ?? ""}`;
      break;
    }
    case "bounty_win": {
      const bt = payload.bounty_title as string | undefined;
      const rw = payload.reward as string | undefined;
      text = `采纳了你的推荐${bt ? `「${bt}」` : ""}${rw ? `，赏金：${rw}` : ""} 🎉`;
      href = `/bounty/${(payload.bounty_id as string) ?? ""}`;
      break;
    }
    case "weekly_digest":
      text = (payload.body as string) ?? "本周回顾来啦";
      href = (payload.url as string) ?? "/foodie";
      break;
    default:
      text = "新消息";
  }
  return { from, fromEmoji, text, href };
}

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session.userId) redirect("/foodie");
  const rows = listNotifications(session.userId, 80);
  // Mark them read on view — slightly aggressive but simple
  markAllNotificationsRead(session.userId);

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold mb-1">通知</h1>
      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">🔕</p>
          <p>暂无通知</p>
        </div>
      ) : (
        rows.map((r) => {
          let payload: Payload = {};
          try { payload = JSON.parse(r.payload); } catch { /* ignore */ }
          const item = renderItem(r.kind, payload);
          return (
            <Link
              key={r.id}
              href={item.href}
              className={`flex items-start gap-3 p-3 rounded-2xl border transition ${
                r.read_at
                  ? "bg-white border-zinc-200"
                  : "bg-amber-50 border-amber-200"
              }`}
            >
              <Avatar emoji={item.fromEmoji} nickname={item.from} size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-800">
                  <span className="font-medium">{item.from}</span> {item.text}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">{timeAgo(r.created_at)}</p>
              </div>
              {!r.read_at && <span className="w-2 h-2 mt-2 rounded-full bg-amber-500 flex-shrink-0" />}
            </Link>
          );
        })
      )}
    </div>
  );
}
