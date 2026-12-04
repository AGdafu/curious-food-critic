import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { listFeedForUser, countFollowing } from "@/lib/queries";
import { ReviewCard } from "@/components/ReviewCard";

export const dynamic = "force-dynamic";

export default async function FeedPage() {
  const session = await getSession();
  if (!session.userId) redirect("/foodie");
  const reviews = listFeedForUser(session.userId, 30);
  const following = countFollowing(session.userId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">关注动态</h1>
        <span className="text-xs text-zinc-500">关注了 {following} 人</span>
      </div>
      {following === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">👀</p>
          <p>你还没关注任何人。</p>
          <Link href="/foodie" className="text-amber-600 text-sm mt-2 inline-block">
            去首页逛逛，找几个同学关注 →
          </Link>
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-zinc-500 text-sm">关注的人还没发新测评。</p>
      ) : (
        reviews.map((r) => <ReviewCard key={r.id} review={r} meId={session.userId} />)
      )}
    </div>
  );
}
