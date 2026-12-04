import Link from "next/link";
import { searchReviews, searchRestaurants } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { ReviewCard } from "@/components/ReviewCard";
import { SearchInput } from "./SearchInput";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q: qRaw } = await searchParams;
  const q = (qRaw ?? "").trim();
  const session = await getSession();
  const meId = session.userId ?? null;

  const restaurants = q ? searchRestaurants(q, 12) : [];
  const reviews = q ? searchReviews(q, 20) : [];

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">搜索</h1>
      <SearchInput initialQ={q} />
      {!q ? (
        <p className="text-sm text-zinc-500">
          输入餐厅名或测评关键词试试
        </p>
      ) : (
        <>
          <section>
            <h2 className="text-base font-semibold mb-2">
              餐厅
              <span className="text-xs text-zinc-400 ml-2">{restaurants.length} 家</span>
            </h2>
            {restaurants.length === 0 ? (
              <p className="text-sm text-zinc-400">没找到匹配的餐厅</p>
            ) : (
              <div className="flex flex-col gap-1">
                {restaurants.map((r) => (
                  <Link
                    key={r.name}
                    href={`/r/${encodeURIComponent(r.name)}`}
                    className="px-3 py-2 bg-white rounded-xl border border-zinc-200 hover:border-amber-400 flex items-center justify-between"
                  >
                    <span className="font-medium">{r.name}</span>
                    <span className="text-xs text-zinc-500">{r.review_count} 测评</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">
              测评
              <span className="text-xs text-zinc-400 ml-2">{reviews.length} 条</span>
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-zinc-400">没找到匹配的测评</p>
            ) : (
              reviews.map((r) => <ReviewCard key={r.id} review={r} meId={meId} />)
            )}
          </section>
        </>
      )}
    </div>
  );
}
