// Per-category color tokens. Static literal class strings so Tailwind JIT
// picks them up. Don't construct these by string interpolation.
//
// Design notes:
//   - active state uses pastel -100 background + -800 text + -300 border +
//     -200 ring. Soft enough to live in a row of chips without anything
//     "shouting" at you, distinct enough to read at a glance.
//   - card badge is even softer: -50 / -700 / -200.
//   - palette spreads ~70° apart on the hue wheel so no two chips read
//     similar at a glance:
//       amber (food/warm) · rose (delivery) · cyan (drink/cool) ·
//       fuchsia (goods/sparkle) · emerald (venue/place)
//   - SortTabs uses slate (neutral system) — must NOT be in this palette.
//   - 全部 chip uses zinc — must NOT be in this palette either.
export const CATEGORIES = [
  {
    key: "restaurant",
    label: "实体饭店",
    short: "饭店",
    emoji: "🍴",
    nameLabel: "餐厅名称",
    namePlaceholder: "比如 海底捞、食堂三楼",
    priceLabel: "作者估人均",
    restBg: "bg-amber-50",
    restText: "text-amber-700",
    restBorder: "border-amber-200",
    activeBg: "bg-amber-100",
    activeText: "text-amber-900",
    activeBorder: "border-amber-400",
    activeRing: "ring-amber-300",
    hoverBorder: "hover:border-amber-400",
    softBg: "bg-amber-50",
    softText: "text-amber-700",
    softBorder: "border-amber-200",
  },
  {
    key: "takeout",
    label: "外卖",
    short: "外卖",
    emoji: "🛵",
    nameLabel: "外卖店 / 菜品",
    namePlaceholder: "比如 杨国福麻辣烫、麦当劳外卖",
    priceLabel: "这次花了",
    restBg: "bg-rose-50",
    restText: "text-rose-700",
    restBorder: "border-rose-200",
    activeBg: "bg-rose-100",
    activeText: "text-rose-900",
    activeBorder: "border-rose-400",
    activeRing: "ring-rose-300",
    hoverBorder: "hover:border-rose-400",
    softBg: "bg-rose-50",
    softText: "text-rose-700",
    softBorder: "border-rose-200",
  },
  {
    key: "drink",
    label: "饮品",
    short: "饮品",
    emoji: "🧋",
    nameLabel: "饮品店 / 饮品名",
    namePlaceholder: "比如 喜茶、瑞幸生椰拿铁",
    priceLabel: "单杯价",
    restBg: "bg-cyan-50",
    restText: "text-cyan-700",
    restBorder: "border-cyan-200",
    activeBg: "bg-cyan-100",
    activeText: "text-cyan-900",
    activeBorder: "border-cyan-400",
    activeRing: "ring-cyan-300",
    hoverBorder: "hover:border-cyan-400",
    softBg: "bg-cyan-50",
    softText: "text-cyan-700",
    softBorder: "border-cyan-200",
  },
  {
    key: "snacks",
    label: "零食系列",
    short: "零食",
    emoji: "🍿",
    nameLabel: "零食名称",
    namePlaceholder: "比如 可爱多、乐事薯片、卫龙辣条",
    priceLabel: "单价",
    restBg: "bg-lime-50",
    restText: "text-lime-700",
    restBorder: "border-lime-200",
    activeBg: "bg-lime-100",
    activeText: "text-lime-900",
    activeBorder: "border-lime-400",
    activeRing: "ring-lime-300",
    hoverBorder: "hover:border-lime-400",
    softBg: "bg-lime-50",
    softText: "text-lime-700",
    softBorder: "border-lime-200",
  },
  {
    key: "goods",
    label: "好物推荐",
    short: "好物",
    emoji: "✨",
    nameLabel: "物品名称",
    namePlaceholder: "比如 拼豆 5mm、晨光 G2 中性笔",
    priceLabel: "单价",
    restBg: "bg-fuchsia-50",
    restText: "text-fuchsia-700",
    restBorder: "border-fuchsia-200",
    activeBg: "bg-fuchsia-100",
    activeText: "text-fuchsia-900",
    activeBorder: "border-fuchsia-400",
    activeRing: "ring-fuchsia-300",
    hoverBorder: "hover:border-fuchsia-400",
    softBg: "bg-fuchsia-50",
    softText: "text-fuchsia-700",
    softBorder: "border-fuchsia-200",
  },
  {
    key: "venue",
    label: "实体店推荐",
    short: "实体店",
    emoji: "🏠",
    nameLabel: "店铺 / 场所名称",
    namePlaceholder: "比如 攀岩馆、密室逃脱、宠物店",
    priceLabel: "作者花了",
    restBg: "bg-emerald-50",
    restText: "text-emerald-700",
    restBorder: "border-emerald-200",
    activeBg: "bg-emerald-100",
    activeText: "text-emerald-900",
    activeBorder: "border-emerald-400",
    activeRing: "ring-emerald-300",
    hoverBorder: "hover:border-emerald-400",
    softBg: "bg-emerald-50",
    softText: "text-emerald-700",
    softBorder: "border-emerald-200",
  },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export const CATEGORY_KEYS: CategoryKey[] = CATEGORIES.map((c) => c.key);

export function categoryMeta(key: string | null | undefined) {
  return (
    CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0]
  );
}

export const DEFAULT_CATEGORY: CategoryKey = "restaurant";

// ─────────────── 主食类型 (dish type) ───────────────
// 测评时点选的细分品种，独立于上面的大品类。单选、可不选。
// key 用 ascii，存进 reviews.dish_type；转盘按它做「品种」筛选。
export const DISH_TYPES = [
  { key: "stirfry", label: "小炒", emoji: "🥘" },
  { key: "fastfood", label: "快餐", emoji: "🍱" },
  { key: "porkchop", label: "猪扒饭", emoji: "🍛" },
  { key: "ricebowl", label: "盖饭·煲仔饭", emoji: "🍚" },
  { key: "noodles", label: "面食", emoji: "🍜" },
  { key: "ricenoodle", label: "粉·米线", emoji: "🥣" },
  { key: "bbq", label: "烧烤·串串", emoji: "🍢" },
  { key: "grill", label: "烤肉·烤鱼", emoji: "🔥" },
  { key: "hotpot", label: "火锅", emoji: "🍲" },
  { key: "malatang", label: "麻辣烫·冒菜", emoji: "🌶️" },
  { key: "braised", label: "卤味", emoji: "🍖" },
  { key: "japanese", label: "日料", emoji: "🍣" },
  { key: "korean", label: "韩餐", emoji: "🫕" },
  { key: "western", label: "西餐·意面", emoji: "🍝" },
  { key: "burger", label: "汉堡", emoji: "🍔" },
  { key: "friedchicken", label: "炸鸡", emoji: "🍗" },
  { key: "bun", label: "包子", emoji: "🥟" },
  { key: "seafood", label: "海鲜", emoji: "🦐" },
  { key: "salad", label: "轻食·沙拉", emoji: "🥗" },
  { key: "dessert", label: "甜品·烘焙", emoji: "🍰" },
  { key: "drink", label: "奶茶·饮品", emoji: "🧋" },
  { key: "snack", label: "小吃·夜市", emoji: "🍡" },
  { key: "other", label: "其他", emoji: "🍽️" },
] as const;

export type DishTypeKey = (typeof DISH_TYPES)[number]["key"];

export const DISH_TYPE_KEYS: DishTypeKey[] = DISH_TYPES.map((d) => d.key);

// ─────────────── 饮料类型 (drink type) ───────────────
// 饮品分类专用的细分品种。和主食类型一样：单选、可不选，存进同一列 dish_type。
export const DRINK_TYPES = [
  { key: "milktea", label: "奶茶", emoji: "🧋" },
  { key: "fruittea", label: "果茶", emoji: "🍹" },
  { key: "puretea", label: "纯茶", emoji: "🍵" },
  { key: "coffee", label: "咖啡", emoji: "☕" },
  { key: "soda", label: "碳酸·汽水", emoji: "🥤" },
  { key: "sparkling", label: "气泡水", emoji: "🫧" },
  { key: "juice", label: "果汁·鲜榨", emoji: "🧃" },
  { key: "yogurt", label: "酸奶·乳饮", emoji: "🥛" },
  { key: "smoothie", label: "奶昔·冰沙", emoji: "🧊" },
  { key: "plant", label: "椰乳·植物基", emoji: "🥥" },
  { key: "hot", label: "热饮", emoji: "♨️" },
  { key: "wine", label: "小酒·微醺", emoji: "🍺" },
  { key: "other", label: "其他", emoji: "🫗" },
] as const;

export type DrinkTypeKey = (typeof DRINK_TYPES)[number]["key"];

export const DRINK_TYPE_KEYS: DrinkTypeKey[] = DRINK_TYPES.map((d) => d.key);

// ─────────────── 零食类型 (snack type) ───────────────
// 零食系列专用的细分品种。和主食类型一样：可多选、可不选，存进同一列 dish_type。
export const SNACK_TYPES = [
  { key: "icecream", label: "冰棒·雪糕", emoji: "🍦" },
  { key: "chips", label: "薯片·膨化", emoji: "🍟" },
  { key: "latiao", label: "辣条", emoji: "🌶️" },
  { key: "biscuit", label: "饼干", emoji: "🍪" },
  { key: "candy", label: "糖果", emoji: "🍬" },
  { key: "chocolate", label: "巧克力", emoji: "🍫" },
  { key: "nuts", label: "坚果·炒货", emoji: "🥜" },
  { key: "meatsnack", label: "肉脯·肉干", emoji: "🥓" },
  { key: "driedfruit", label: "果干·蜜饯", emoji: "🍑" },
  { key: "seaweed", label: "海苔", emoji: "🍙" },
  { key: "bread", label: "面包·糕点", emoji: "🥐" },
  { key: "instant", label: "泡面·方便食品", emoji: "🍜" },
  { key: "jelly", label: "果冻·布丁", emoji: "🍮" },
  { key: "spicysnack", label: "卤味·零嘴", emoji: "🍢" },
  { key: "other", label: "其他", emoji: "🍡" },
] as const;

export type SnackTypeKey = (typeof SNACK_TYPES)[number]["key"];

export const SNACK_TYPE_KEYS: SnackTypeKey[] = SNACK_TYPES.map((d) => d.key);

// 三套类型的 key 合集，用于后端校验 dish_type 字段。
export const ALL_TYPE_KEYS: string[] = Array.from(
  new Set<string>([...DISH_TYPE_KEYS, ...DRINK_TYPE_KEYS, ...SNACK_TYPE_KEYS])
);

type TypeOption = { key: string; label: string; emoji: string };

// 按大品类返回该用哪一套细分类型：
//   饭店 / 外卖 → 主食类型；饮品 → 饮料类型；好物 / 实体店 → 不需要（返回 null）。
export function typeListForCategory(
  category: string | null | undefined
): readonly TypeOption[] | null {
  if (category === "drink") return DRINK_TYPES;
  if (category === "snacks") return SNACK_TYPES;
  if (category === "restaurant" || category === "takeout") return DISH_TYPES;
  return null;
}

export function typeSectionLabel(category: string | null | undefined): string {
  if (category === "drink") return "饮料类型";
  if (category === "snacks") return "零食类型";
  return "主食类型";
}

// 展示用：跨三套表查 emoji/label；命中「其他」且带自定义文本时显示自定义文本。
export function dishTypeMeta(key: string | null | undefined) {
  return (
    DISH_TYPES.find((d) => d.key === key) ??
    DRINK_TYPES.find((d) => d.key === key) ??
    SNACK_TYPES.find((d) => d.key === key) ??
    null
  );
}

export function formatTypeBadge(
  category: string | null | undefined,
  key: string | null | undefined,
  other?: string | null
): { emoji: string; label: string } | null {
  if (!key) return null;
  const list = typeListForCategory(category);
  const meta = (list ?? []).find((t) => t.key === key) ?? dishTypeMeta(key);
  if (!meta) return null;
  if (key === "other" && other && other.trim()) {
    return { emoji: meta.emoji, label: other.trim() };
  }
  return { emoji: meta.emoji, label: meta.label };
}
