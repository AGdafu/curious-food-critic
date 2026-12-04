import { ReviewCard } from "@/components/ReviewCard";
import { listReviewsByTag } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ tag: string }> };

export default async function TagPage({ params }: Props) {
  const { tag } = await params;
  const decoded = decodeURIComponent(tag);
  const reviews = listReviewsByTag(decoded);
  const session = await getSession();
  const meId = session.userId ?? null;

  return (
    <div className="flex flex-col gap-4">
      <section className="bg-white rounded-2xl border border-zinc-200 p-5">
        <p className="text-xs text-zinc-500 mb-1">标签</p>
        <h1 className="text-2xl font-bold text-sky-700">#{decoded}</h1>
        <p className="text-sm text-zinc-500 mt-1">
          共 {reviews.length} 条带这个标签的测评
        </p>
      </section>
      {reviews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">🏷️</p>
          <p>还没人用过 #{decoded} 这个标签</p>
        </div>
      ) : (
        reviews.map((r) => <ReviewCard key={r.id} review={r} meId={meId} />)
      )}
    </div>
  );
}
