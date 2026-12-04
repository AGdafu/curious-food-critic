// Server component that fetches + renders the home feed. Wrapped in
// <Suspense> by page.tsx so chip / sort-tab navigation can show a skeleton
// instantly while this re-runs the DB query on the server.
import { listHomeFeed, listBlockedIds, type FeedSort } from "@/lib/queries";
import { ReviewCard } from "@/components/ReviewCard";
import { getSession } from "@/lib/session";
import type { CategoryKey } from "@/lib/categories";

type Props = {
  sort: FeedSort;
  category: CategoryKey | null;
  dishType: string | null;
};

export async function ReviewList({ sort, category, dishType }: Props) {
  const session = await getSession();
  const meId = session.userId ?? null;
  const blocked = meId ? listBlockedIds(meId) : [];
  const reviews = await listHomeFeed(sort, category, dishType, blocked);

  if (reviews.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
        <p className="text-4xl mb-2">🍽️</p>
        <p>还没有测评。来当第一个开荤的吧！</p>
      </div>
    );
  }

  return (
    <>
      {reviews.map((r) => (
        <ReviewCard key={r.id} review={r} meId={meId} />
      ))}
    </>
  );
}

export function ReviewListSkeleton() {
  return (
    <div className="flex flex-col gap-3 animate-pulse">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3"
        >
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-zinc-200" />
            <div className="h-3 w-20 bg-zinc-200 rounded" />
          </div>
          <div className="h-5 w-2/3 bg-zinc-200 rounded" />
          <div className="h-3 w-full bg-zinc-100 rounded" />
          <div className="h-3 w-5/6 bg-zinc-100 rounded" />
        </div>
      ))}
    </div>
  );
}
