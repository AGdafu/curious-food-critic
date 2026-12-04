import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getReviewById } from "@/lib/queries";
import { parseImages, parseTags, parseDishTypes } from "@/lib/db";
import type { RatingValue, OfflineStoreKey } from "@/lib/ratings";
import { EditReviewForm } from "./form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditReviewPage({ params }: Props) {
  const { id } = await params;
  const session = await getSession();
  if (!session.userId) redirect("/foodie");

  const data = getReviewById(id);
  if (!data) notFound();
  if (data.user_id !== session.userId) {
    redirect(`/p/${id}`);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">编辑测评</h1>
      <p className="text-sm text-zinc-500 mb-5">
        餐厅名不能改（同名才归一个合集）；其他都能改。
      </p>
      <EditReviewForm
        reviewId={data.id}
        restaurantName={data.restaurant_name}
        initial={{
          avg_price: data.price_text ?? String(data.avg_price),
          ratings: {
            price: data.rating_price as RatingValue,
            taste: data.rating_taste as RatingValue,
            env: data.rating_env as RatingValue,
            service: data.rating_service as RatingValue,
          },
          body: data.body,
          images: parseImages(data.images),
          tags: parseTags(data.tags),
          anonymous: Boolean(data.anonymous),
          category: data.restaurant_category,
          dishTypes: parseDishTypes(data.dish_type),
          dishTypeOther: data.dish_type_other ?? null,
          location: data.location ?? null,
          offlineStore:
            (data.offline_store as OfflineStoreKey | null) ?? "unknown",
        }}
      />
    </div>
  );
}
