export const RATING_LEVELS = [
  { value: 5, label: "夯", emoji: "🔥", color: "bg-red-500 text-white", ring: "ring-red-500" },
  { value: 4, label: "顶级", emoji: "👑", color: "bg-amber-400 text-white", ring: "ring-amber-400" },
  { value: 3, label: "人上人", emoji: "😋", color: "bg-emerald-500 text-white", ring: "ring-emerald-500" },
  { value: 2, label: "NPC", emoji: "😐", color: "bg-zinc-400 text-white", ring: "ring-zinc-400" },
  { value: 1, label: "拉完了", emoji: "💀", color: "bg-zinc-800 text-white", ring: "ring-zinc-800" },
] as const;

export type RatingValue = (typeof RATING_LEVELS)[number]["value"];

export const RATING_DIMENSIONS = [
  { key: "price", label: "价格" },
  { key: "taste", label: "口味" },
  { key: "env", label: "环境" },
  { key: "service", label: "服务" },
] as const;

export type RatingDimension = (typeof RATING_DIMENSIONS)[number]["key"];

// ─────────────── 按分类的评分项 ───────────────
// 物理上只有 4 个评分列（price→taste→env→service）。不同大分类复用这 4 个
// 槽位、贴不同标签、只用前 N 个：求平均时只除以实际用到的项数，未用到的列写
// 中性值 3（见 INACTIVE_RATING），不参与展示也不参与平均。
// ⚠️ 改这里的项数时，queries.ts 里的 catAvgExpr 也要同步改。
export type RatingDimKey = "price" | "taste" | "env" | "service";
export type RatingDim = { key: RatingDimKey; label: string };

export const INACTIVE_RATING = 3;

const CATEGORY_RATING_DIMS: Record<string, RatingDim[]> = {
  restaurant: [
    { key: "price", label: "价格" },
    { key: "taste", label: "口味" },
    { key: "env", label: "环境" },
    { key: "service", label: "服务" },
  ],
  takeout: [
    { key: "price", label: "价格" },
    { key: "taste", label: "口味" },
  ],
  drink: [
    { key: "price", label: "价格" },
    { key: "taste", label: "口味" },
  ],
  snacks: [
    { key: "price", label: "价格" },
    { key: "taste", label: "口味" },
  ],
  goods: [
    { key: "price", label: "性价比" },
    { key: "taste", label: "实用性" },
    { key: "env", label: "美观程度" },
  ],
  venue: [
    { key: "price", label: "性价比" },
    { key: "taste", label: "装修" },
    { key: "env", label: "体验感受" },
  ],
};

export function ratingDimsForCategory(
  category: string | null | undefined
): RatingDim[] {
  return CATEGORY_RATING_DIMS[category ?? ""] ?? CATEGORY_RATING_DIMS.restaurant;
}

type ReviewRatings = {
  rating_price: number;
  rating_taste: number;
  rating_env: number;
  rating_service: number;
};

// 该分类的综合分：只对它实际用到的评分项求平均（1–5）。
export function reviewAvgScore(
  category: string | null | undefined,
  r: ReviewRatings
): number {
  const dims = ratingDimsForCategory(category);
  const vals: Record<RatingDimKey, number> = {
    price: r.rating_price,
    taste: r.rating_taste,
    env: r.rating_env,
    service: r.rating_service,
  };
  const sum = dims.reduce((s, d) => s + vals[d.key], 0);
  return sum / dims.length;
}

// 好物/零食是纯商品，没有「位置」。
export function categoryHasLocation(
  category: string | null | undefined
): boolean {
  return category !== "goods" && category !== "snacks";
}

// ─────────────── 外卖专用：有无线下门店 ───────────────
// 不是 1–5 评分，是个三档状态，单独存在 reviews.offline_store 列，不计入综合分。
export const OFFLINE_STORE_OPTIONS = [
  { key: "no", label: "没有", emoji: "🚫" },
  { key: "unknown", label: "不知道", emoji: "🤷" },
  { key: "yes", label: "有", emoji: "🏪" },
] as const;

export type OfflineStoreKey = (typeof OFFLINE_STORE_OPTIONS)[number]["key"];

export const OFFLINE_STORE_KEYS: OfflineStoreKey[] = OFFLINE_STORE_OPTIONS.map(
  (o) => o.key
);

export function categoryHasOfflineStore(
  category: string | null | undefined
): boolean {
  return category === "takeout";
}

export function offlineStoreMeta(key: string | null | undefined) {
  return OFFLINE_STORE_OPTIONS.find((o) => o.key === key) ?? null;
}

export function levelOf(value: number | null | undefined) {
  return RATING_LEVELS.find((l) => l.value === value);
}

export function modeOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = values[0];
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount || (c === bestCount && v > best)) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

// 解析人均价格输入：支持单价 "68" 与区间 "50-100"（破折号/连字符/波浪号都行）。
// priceText 仅在区间时保留原文用于展示；avgPrice 为数值（区间取中点），供排序/转盘/求平均。
export function parsePriceInput(
  raw: string
): { priceText: string | null; avgPrice: number } | null {
  const s = raw.replace(/[—–~～]/g, "-").replace(/[^\d.-]/g, "");
  const nums = s
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return null;
  const avgPrice = nums.reduce((a, b) => a + b, 0) / nums.length;
  const isRange = s.includes("-") && nums.length >= 2;
  return { priceText: isRange ? s : null, avgPrice };
}

export function normalizeRestaurantName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function restaurantSlug(name: string): string {
  return encodeURIComponent(normalizeRestaurantName(name));
}
