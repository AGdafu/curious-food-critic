import { getSession } from "@/lib/session";
import {
  getUserById,
  listPkBattles,
  listSpinCandidates,
} from "@/lib/queries";
import { PkArena } from "./PkArena";

export const dynamic = "force-dynamic";

export default async function PkPage() {
  const session = await getSession();
  const me = session.userId ? getUserById(session.userId) : null;
  const battles = listPkBattles(me?.id ?? null);
  const candidates = listSpinCandidates();

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">⚔️ PK 场</h1>
        <p className="text-sm text-zinc-500 mt-1">
          捉对厮杀，投出你心里的那一个。店、外卖、奶茶、可乐……想 PK 啥都行。
        </p>
      </header>
      <PkArena
        initialBattles={battles}
        candidates={candidates}
        canPost={Boolean(me)}
        meId={me?.id ?? null}
      />
    </div>
  );
}
