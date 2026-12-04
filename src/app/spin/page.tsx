import Link from "next/link";
import { listSpinCandidates } from "@/lib/queries";
import { SpinWheel } from "./SpinWheel";

export const dynamic = "force-dynamic";

export default async function SpinPage() {
  const candidates = listSpinCandidates();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">🎯 今天吃什么</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            选择困难症救星 · 交给命运
          </p>
        </div>
        <Link
          href="/rank"
          className="text-sm px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-700 font-medium hover:bg-zinc-200 whitespace-nowrap"
        >
          🏅 看榜单
        </Link>
      </div>

      {candidates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">🍽️</p>
          <p>还没有测评过的地方，</p>
          <Link href="/new" className="text-amber-600">
            去写第一条
          </Link>
          ，转盘就有内容啦。
        </div>
      ) : (
        <SpinWheel candidates={candidates} />
      )}
    </div>
  );
}
