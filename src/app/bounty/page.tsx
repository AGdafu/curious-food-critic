import { getSession } from "@/lib/session";
import { getUserById, listBounties } from "@/lib/queries";
import { BountyBoard } from "./BountyBoard";

export const dynamic = "force-dynamic";

export default async function BountyPage() {
  const session = await getSession();
  const me = session.userId ? getUserById(session.userId) : null;
  const bounties = listBounties();

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">🎯 悬赏求测评</h1>
        <p className="text-sm text-zinc-500 mt-1">
          想吃又拿不定主意？发个悬赏让大家给你推荐，挑中的人能拿你设的赏。
        </p>
      </header>
      <BountyBoard
        initialBounties={bounties}
        canPost={Boolean(me)}
        meId={me?.id ?? null}
      />
    </div>
  );
}
