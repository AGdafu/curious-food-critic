import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { createPkBattle, listPkBattles, type PkContestant } from "@/lib/queries";
import { CATEGORY_KEYS } from "@/lib/categories";

export const runtime = "nodejs";

const optionSchema = z.object({
  name: z.string().trim().min(1).max(40),
  category: z.string().optional(),
  restaurant_id: z.string().nullish(),
});

const createSchema = z.object({
  options: z.array(optionSchema).min(2).max(8),
  title: z.string().trim().max(40).optional(),
});

export async function GET() {
  const session = await getSession();
  return NextResponse.json({ battles: listPkBattles(session.userId ?? null) });
}

function resolveOption(
  s: z.infer<typeof optionSchema>,
  db: ReturnType<typeof getDb>
): PkContestant {
  if (s.restaurant_id) {
    const r = db
      .prepare("SELECT name, category FROM restaurants WHERE id = ?")
      .get(s.restaurant_id) as { name: string; category: string } | undefined;
    if (r) {
      return { name: r.name, category: r.category, restaurantId: s.restaurant_id };
    }
  }
  const category =
    s.category && (CATEGORY_KEYS as string[]).includes(s.category)
      ? s.category
      : "restaurant";
  return { name: s.name.trim(), category, restaurantId: null };
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "字段错误" }, { status: 400 });
  }
  const db = getDb();
  const options = parsed.data.options.map((o) => resolveOption(o, db));
  const names = options.map((o) => o.name);
  if (new Set(names).size < names.length) {
    return NextResponse.json({ error: "选项名字不能重复" }, { status: 400 });
  }
  const finalTitle =
    parsed.data.title?.trim() || names.slice(0, 3).join(" vs ") + (names.length > 3 ? "…" : "");
  const id = createPkBattle(session.userId, options, finalTitle);
  return NextResponse.json({ ok: true, id });
}
