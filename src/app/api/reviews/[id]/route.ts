import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { revalidateFeed } from "@/lib/queries";
import { ALL_TYPE_KEYS, CATEGORY_KEYS } from "@/lib/categories";
import { OFFLINE_STORE_KEYS } from "@/lib/ratings";

export const runtime = "nodejs";

const patchSchema = z.object({
  avg_price: z.number().positive().max(99999).optional(),
  price_text: z.string().max(20).regex(/^[\d.-]+$/).nullish(),
  rating_price: z.number().int().min(1).max(5).optional(),
  rating_taste: z.number().int().min(1).max(5).optional(),
  rating_env: z.number().int().min(1).max(5).optional(),
  rating_service: z.number().int().min(1).max(5).optional(),
  body: z.string().trim().min(1).max(3000).optional(),
  images: z.array(z.string()).max(9).optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
  anonymous: z.boolean().optional(),
  dish_type: z
    .array(z.enum(ALL_TYPE_KEYS as unknown as [string, ...string[]]))
    .max(15)
    .nullish(),
  dish_type_other: z.string().trim().max(20).nullish(),
  location: z.string().trim().max(100).nullish(),
  offline_store: z
    .enum(OFFLINE_STORE_KEYS as unknown as [string, ...string[]])
    .nullish(),
  extra_categories: z
    .array(z.enum(CATEGORY_KEYS as unknown as [string, ...string[]]))
    .max(4)
    .nullish(),
});

async function checkOwnership(id: string, userId: string) {
  const row = getDb()
    .prepare("SELECT user_id FROM reviews WHERE id = ?")
    .get(id) as { user_id: string } | undefined;
  if (!row) return "not_found" as const;
  if (row.user_id !== userId) return "forbidden" as const;
  return "ok" as const;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await params;
  const check = await checkOwnership(id, session.userId);
  if (check === "not_found")
    return NextResponse.json({ error: "测评不存在" }, { status: 404 });
  if (check === "forbidden")
    return NextResponse.json({ error: "不是你的测评" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const v = parsed.data;
  const sets: string[] = [];
  const args: unknown[] = [];
  if (v.avg_price !== undefined) {
    sets.push("avg_price = ?");
    args.push(v.avg_price);
  }
  if (v.price_text !== undefined) {
    sets.push("price_text = ?");
    args.push(v.price_text ?? null);
  }
  for (const k of ["rating_price", "rating_taste", "rating_env", "rating_service"] as const) {
    if (v[k] !== undefined) {
      sets.push(`${k} = ?`);
      args.push(v[k]);
    }
  }
  if (v.body !== undefined) {
    sets.push("body = ?");
    args.push(v.body);
  }
  if (v.images !== undefined) {
    sets.push("images = ?");
    args.push(JSON.stringify(v.images));
  }
  if (v.tags !== undefined) {
    sets.push("tags = ?");
    args.push(JSON.stringify(v.tags));
  }
  if (v.anonymous !== undefined) {
    sets.push("anonymous = ?");
    args.push(v.anonymous ? 1 : 0);
  }
  if (v.dish_type !== undefined) {
    const dts = (v.dish_type ?? []).filter(Boolean);
    sets.push("dish_type = ?");
    args.push(dts.length ? JSON.stringify(dts) : null);
    // 自定义文本与 dish_type 绑定写入：只有选了「其他」才保留
    sets.push("dish_type_other = ?");
    args.push(
      dts.includes("other") && v.dish_type_other ? v.dish_type_other : null
    );
  }
  if (v.location !== undefined) {
    sets.push("location = ?");
    args.push(v.location || null);
  }
  if (v.offline_store !== undefined) {
    sets.push("offline_store = ?");
    args.push(v.offline_store ?? null);
  }
  if (v.extra_categories !== undefined) {
    const extras = (v.extra_categories ?? []).filter(Boolean);
    sets.push("extra_categories = ?");
    args.push(extras.length ? JSON.stringify(extras) : null);
  }
  if (sets.length === 0) {
    return NextResponse.json({ error: "没有可改字段" }, { status: 400 });
  }
  sets.push("updated_at = datetime('now')");
  args.push(id);
  getDb()
    .prepare(`UPDATE reviews SET ${sets.join(", ")} WHERE id = ?`)
    .run(...args);
  revalidateFeed();
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await params;
  const check = await checkOwnership(id, session.userId);
  if (check === "not_found")
    return NextResponse.json({ error: "测评不存在" }, { status: 404 });
  if (check === "forbidden")
    return NextResponse.json({ error: "不是你的测评" }, { status: 403 });

  getDb().prepare("DELETE FROM reviews WHERE id = ?").run(id);
  revalidateFeed();
  return NextResponse.json({ ok: true });
}
