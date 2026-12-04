import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, uuid, type DbRestaurant } from "@/lib/db";
import { getSession } from "@/lib/session";
import { normalizeRestaurantName, OFFLINE_STORE_KEYS } from "@/lib/ratings";
import { CATEGORY_KEYS, DEFAULT_CATEGORY, ALL_TYPE_KEYS } from "@/lib/categories";
import { revalidateFeed } from "@/lib/queries";

export const runtime = "nodejs";

const schema = z.object({
  restaurant: z.string().trim().min(1).max(60),
  categories: z
    .array(z.enum(CATEGORY_KEYS as unknown as [string, ...string[]]))
    .min(1)
    .max(5)
    .default([DEFAULT_CATEGORY]),
  avg_price: z.number().positive().max(99999),
  price_text: z.string().max(20).regex(/^[\d.-]+$/).nullish(),
  rating_price: z.number().int().min(1).max(5),
  rating_taste: z.number().int().min(1).max(5),
  rating_env: z.number().int().min(1).max(5),
  rating_service: z.number().int().min(1).max(5),
  body: z.string().trim().min(1).max(3000),
  images: z.array(z.string()).max(9).default([]),
  tags: z.array(z.string().max(30)).max(10).default([]),
  anonymous: z.boolean().default(false),
  dish_type: z
    .array(z.enum(ALL_TYPE_KEYS as unknown as [string, ...string[]]))
    .max(15)
    .nullish(),
  dish_type_other: z.string().trim().max(20).nullish(),
  location: z.string().trim().max(100).nullish(),
  offline_store: z
    .enum(OFFLINE_STORE_KEYS as unknown as [string, ...string[]])
    .nullish(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "无效请求" }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "字段校验失败" }, { status: 400 });
  }
  const v = parsed.data;
  const name_norm = normalizeRestaurantName(v.restaurant);
  // First selected category is the "primary": it decides which restaurant
  // collection this review groups into. The rest are stored on the review as
  // extra tags (don't affect grouping). Dedupe defensively.
  const uniqueCats = Array.from(new Set(v.categories));
  const primaryCategory = uniqueCats[0];
  const extraCategories = uniqueCats.slice(1);

  const db = getDb();
  // Look up by name_norm AND category — same name in a different category
  // (e.g. "麦当劳" 实体饭店 vs "麦当劳" 外卖) gets its own collection.
  let restaurant = db
    .prepare("SELECT * FROM restaurants WHERE name_norm = ? AND category = ?")
    .get(name_norm, primaryCategory) as DbRestaurant | undefined;

  if (!restaurant) {
    const id = uuid();
    db.prepare(
      "INSERT INTO restaurants (id, name, name_norm, cover_url, category) VALUES (?, ?, ?, ?, ?)"
    ).run(id, v.restaurant, name_norm, v.images[0] ?? null, primaryCategory);
    restaurant = {
      id,
      name: v.restaurant,
      name_norm,
      cover_url: v.images[0] ?? null,
      category: primaryCategory,
      created_at: "",
    };
  }

  // 主食/饮料/零食类型现在可多选，存 JSON 数组。自定义文本只在选了「其他」时才有意义。
  const dishTypes = (v.dish_type ?? []).filter(Boolean);
  const dishTypeStored = dishTypes.length ? JSON.stringify(dishTypes) : null;
  const dishTypeOther =
    dishTypes.includes("other") && v.dish_type_other ? v.dish_type_other : null;

  const reviewId = uuid();
  db.prepare(
    `INSERT INTO reviews
    (id, user_id, restaurant_id, avg_price, price_text, rating_price, rating_taste, rating_env, rating_service, body, images, tags, anonymous, dish_type, dish_type_other, location, offline_store, extra_categories)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    reviewId,
    session.userId,
    restaurant.id,
    v.avg_price,
    v.price_text ?? null,
    v.rating_price,
    v.rating_taste,
    v.rating_env,
    v.rating_service,
    v.body,
    JSON.stringify(v.images),
    JSON.stringify(v.tags ?? []),
    v.anonymous ? 1 : 0,
    dishTypeStored,
    dishTypeOther,
    v.location || null,
    v.offline_store ?? null,
    extraCategories.length ? JSON.stringify(extraCategories) : null
  );

  revalidateFeed();
  return NextResponse.json({ ok: true, id: reviewId });
}
