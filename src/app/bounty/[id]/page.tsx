import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { getBounty, getUserById, listBountyAnswers } from "@/lib/queries";
import { BountyDetail } from "./BountyDetail";

export const dynamic = "force-dynamic";

export default async function BountyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const bounty = getBounty(id);
  if (!bounty) notFound();
  const answers = listBountyAnswers(id);
  const session = await getSession();
  const me = session.userId ? getUserById(session.userId) : null;

  return (
    <BountyDetail
      bounty={bounty}
      initialAnswers={answers}
      meId={me?.id ?? null}
      canPost={Boolean(me)}
    />
  );
}
