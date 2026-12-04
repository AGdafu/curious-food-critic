import Link from "next/link";
import { getSession } from "@/lib/session";
import { getUserById, listFavoriteRestaurants } from "@/lib/queries";
import { categoryMeta } from "@/lib/categories";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const session = await getSession();
  if (!session.userId) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
        <p className="text-4xl mb-2">❤️</p>
        <p>登录后才能查看你的「想去」清单。</p>
      </div>
    );
  }

  const me = getUserById(session.userId);
  const favorites = listFavoriteRestaurants(session.userId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">❤️ 我想去的</h1>
        <p className="text-sm text-zinc-500 mt-1">
          {me?.nickname} 收藏的 {favorites.length} 个地方
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">🤍</p>
          <p>还没收藏。逛到想去的地方，点「我也想去」就会出现在这里。</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {favorites.map((f) => {
            const m = categoryMeta(f.category);
            return (
              <Link
                key={f.id}
                href={`/r/${encodeURIComponent(f.name)}?cat=${f.category}`}
                className="flex items-center gap-3 bg-white rounded-2xl border border-zinc-200 p-4 transition-all hover:border-rose-300 hover:shadow-md"
              >
                <span
                  className={`flex-shrink-0 text-sm px-2 py-1 rounded-md border ${m.softBg} ${m.softText} ${m.softBorder}`}
                >
                  {m.emoji} {m.short}
                </span>
                <span className="font-semibold flex-1 min-w-0 truncate">{f.name}</span>
                <span className="text-xs text-zinc-400 whitespace-nowrap">
                  {f.review_count} 条测评
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
