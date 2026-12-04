import { getSession } from "@/lib/session";
import { NewReviewForm } from "./form";
import { NeedLogin } from "./NeedLogin";

export const dynamic = "force-dynamic";

export default async function NewReviewPage() {
  const session = await getSession();
  if (!session.userId) {
    return <NeedLogin />;
  }
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">写一条测评</h1>
      <NewReviewForm />
    </div>
  );
}
