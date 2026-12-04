"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { RatingPicker } from "@/components/RatingPicker";
import { EmojiPicker } from "@/components/EmojiPicker";
import { TagInput } from "@/components/TagInput";
import { OfflineStorePicker } from "@/components/OfflineStorePicker";
import {
  parsePriceInput,
  ratingDimsForCategory,
  categoryHasLocation,
  categoryHasOfflineStore,
  INACTIVE_RATING,
  type RatingValue,
  type RatingDimKey,
  type OfflineStoreKey,
} from "@/lib/ratings";
import { isQuickReview } from "@/lib/quality";
import { CATEGORIES, DEFAULT_CATEGORY, type CategoryKey, categoryMeta, typeListForCategory, typeSectionLabel } from "@/lib/categories";
import { prepareImageForUpload } from "@/lib/clientImage";

type Ratings = {
  price: RatingValue | null;
  taste: RatingValue | null;
  env: RatingValue | null;
  service: RatingValue | null;
};

const DRAFT_KEY = "curious-foodie:draft:new-review";

type Draft = {
  restaurant: string;
  category?: CategoryKey;
  categories?: CategoryKey[];
  dishType?: string | null; // 旧草稿兼容（曾是单选）
  dishTypes?: string[];
  dishTypeOther?: string | null;
  location?: string;
  offlineStore?: OfflineStoreKey;
  avgPrice: string;
  ratings: Ratings;
  body: string;
  images: string[];
  anonymous?: boolean;
  tags?: string[];
};

const NUDGE_TEMPLATES = [
  { label: "哪一道最戳你？", insert: "\n\n最戳我的是：" },
  { label: "哪里翻车了？", insert: "\n\n翻车的地方：" },
  { label: "会带谁来？", insert: "\n\n会带 XX 来，因为 " },
];

function loadDraft(): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function saveDraft(d: Draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* quota or sandboxed — silent */
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

export function NewReviewForm() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryKey[]>([DEFAULT_CATEGORY]);
  const [dishTypes, setDishTypes] = useState<string[]>([]);
  const [dishTypeOther, setDishTypeOther] = useState("");
  const [restaurant, setRestaurant] = useState("");
  const [location, setLocation] = useState("");
  const [offlineStore, setOfflineStore] = useState<OfflineStoreKey>("unknown");
  const [avgPrice, setAvgPrice] = useState("");
  const [ratings, setRatings] = useState<Ratings>({
    price: null,
    taste: null,
    env: null,
    service: null,
  });
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [anonymous, setAnonymous] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const restoredOnce = useRef(false);
  const nudgeShownRef = useRef(false);
  const submittingRef = useRef(false);

  // Restore draft on mount
  useEffect(() => {
    if (restoredOnce.current) return;
    restoredOnce.current = true;
    const d = loadDraft();
    if (!d) return;
    const nonEmpty =
      d.restaurant || d.body || d.avgPrice || d.images.length > 0;
    if (!nonEmpty) return;
    setRestaurant(d.restaurant ?? "");
    if (d.categories?.length) setCategories([d.categories[0]]);
    else if (d.category) setCategories([d.category]);
    setDishTypes(d.dishTypes ?? (d.dishType ? [d.dishType] : []));
    setDishTypeOther(d.dishTypeOther ?? "");
    setLocation(d.location ?? "");
    setOfflineStore(d.offlineStore ?? "unknown");
    setAvgPrice(d.avgPrice ?? "");
    setRatings(d.ratings ?? { price: null, taste: null, env: null, service: null });
    setBody(d.body ?? "");
    setImages(d.images ?? []);
    setTags(d.tags ?? []);
    setAnonymous(Boolean(d.anonymous));
    setDraftRestored(true);
  }, []);

  // Autosave (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      saveDraft({ restaurant, categories, dishTypes, dishTypeOther, location, offlineStore, avgPrice, ratings, body, images, tags, anonymous });
    }, 300);
    return () => clearTimeout(t);
  }, [restaurant, categories, dishTypes, dishTypeOther, location, offlineStore, avgPrice, ratings, body, images, tags, anonymous]);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const remaining = 9 - images.length;
      const list = files.slice(0, remaining);
      if (list.length === 0) return;
      setUploading(true);
      setError(null);
      try {
        const uploaded: string[] = [];
        for (const f of list) {
          const prepared = await prepareImageForUpload(f);
          const fd = new FormData();
          fd.append("file", prepared);
          const res = await fetch("/api/upload", { method: "POST", body: fd });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error ?? "上传失败");
          }
          const { url } = await res.json();
          uploaded.push(url);
        }
        setImages((cur) => [...cur, ...uploaded]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "上传失败");
      } finally {
        setUploading(false);
      }
    },
    [images.length]
  );

  // Global paste handler — Ctrl+V images anywhere on the form
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const it of items) {
        if (it.kind === "file" && it.type.startsWith("image/")) {
          const f = it.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        uploadFiles(files);
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [uploadFiles]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    await uploadFiles(Array.from(files));
    if (fileRef.current) fileRef.current.value = "";
  }

  function moveImage(from: number, to: number) {
    if (from === to || to < 0 || to >= images.length) return;
    setImages((cur) => {
      const next = [...cur];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  }

  function insertEmojiToBody(emoji: string) {
    const ta = bodyRef.current;
    if (!ta) {
      setBody((b) => b + emoji);
      return;
    }
    const start = ta.selectionStart ?? body.length;
    const end = ta.selectionEnd ?? body.length;
    const next = body.slice(0, start) + emoji + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + emoji.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  function validate(): string | null {
    if (!restaurant.trim()) return "请填写餐厅名称";
    if (!parsePriceInput(avgPrice)) return "请填写人均价格（可写区间，如 50-100）";
    for (const d of ratingDimsForCategory(categories[0])) {
      if (!ratings[d.key]) return `请给「${d.label}」打分`;
    }
    if (!body.trim()) return "请写下你的个人感受";
    return null;
  }

  async function doSubmit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    const price = parsePriceInput(avgPrice);
    // 只有主分类用到的评分项才取用户的打分，没用到的物理列写中性值 3。
    const primaryCat = categories[0];
    const activeKeys = new Set(
      ratingDimsForCategory(primaryCat).map((d) => d.key)
    );
    const ratingFor = (k: RatingDimKey) =>
      activeKeys.has(k) ? ratings[k] : INACTIVE_RATING;
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          restaurant: restaurant.trim(),
          categories,
          dish_type: dishTypes,
          dish_type_other:
            dishTypes.includes("other") ? dishTypeOther.trim() || null : null,
          location: categoryHasLocation(primaryCat)
            ? location.trim() || null
            : null,
          offline_store: categoryHasOfflineStore(primaryCat)
            ? offlineStore
            : null,
          avg_price: price?.avgPrice ?? 0,
          price_text: price?.priceText ?? null,
          rating_price: ratingFor("price"),
          rating_taste: ratingFor("taste"),
          rating_env: ratingFor("env"),
          rating_service: ratingFor("service"),
          body: body.trim(),
          images,
          tags,
          anonymous,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "提交失败");
        return;
      }
      clearDraft();
      router.push(`/p/${data.id}`);
    } catch {
      setError("网络错误");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);
    // Soft nudge to upgrade quick reviews — show at most once per session,
    // then let subsequent submits through regardless of whether content changed.
    if (
      !nudgeShownRef.current &&
      isQuickReview({ bodyLength: body.trim().length, imageCount: images.length })
    ) {
      nudgeShownRef.current = true;
      setNudgeOpen(true);
      return;
    }
    doSubmit();
  }

  function applyTemplate(insert: string) {
    setBody((b) => (b + insert).slice(0, 3000));
    setNudgeOpen(false);
    requestAnimationFrame(() => bodyRef.current?.focus());
  }

  function discardDraft() {
    clearDraft();
    setRestaurant("");
    setDishTypes([]);
    setDishTypeOther("");
    setLocation("");
    setOfflineStore("unknown");
    setAvgPrice("");
    setRatings({ price: null, taste: null, env: null, service: null });
    setBody("");
    setImages([]);
    setTags([]);
    setAnonymous(false);
    setDraftRestored(false);
  }

  // 单选分类：决定餐厅名/价格用语、归到哪个合集、以及下面的细分类型表。
  const primary = categories[0];
  // 饭店/外卖 → 主食类型；饮品 → 饮料类型；零食 → 零食类型；好物/实体店 → 不显示
  const typeList = typeListForCategory(primary);

  function selectCategory(key: CategoryKey) {
    if (key === primary) return;
    setCategories([key]);
    // 分类变了，清掉对不上新类型表的细分类型
    const list = typeListForCategory(key);
    setDishTypes((cur) => cur.filter((k) => list?.some((t) => t.key === k)));
    setDishTypeOther("");
  }

  function toggleDishType(key: string) {
    setDishTypes((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {draftRestored && (
        <div className="text-sm bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg flex items-center justify-between">
          <span>📝 帮你恢复了上次写到一半的内容</span>
          <button
            type="button"
            onClick={discardDraft}
            className="text-xs text-amber-700 hover:text-amber-900 underline"
          >
            从头开始
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium mb-2">
          分类
          <span className="text-xs text-zinc-500 ml-2">
            （选一个 · 决定归到哪个合集）
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const selected = c.key === primary;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => selectCategory(c.key)}
                className={`px-3 py-1.5 rounded-full text-sm border transition active:scale-95 ${
                  selected
                    ? `${c.activeBg} ${c.activeText} ${c.activeBorder} ring-2 ${c.activeRing}`
                    : `bg-white text-zinc-700 border-zinc-300 ${c.hoverBorder}`
                }`}
              >
                {c.emoji} {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {typeList && (
        <div className="bg-white rounded-2xl p-5 border border-zinc-200">
          <p className="text-sm font-medium mb-2">
            {typeSectionLabel(primary)}
            <span className="text-xs text-zinc-500 ml-2">（可选 · 可多选 · 方便「今天吃什么」按品种抽）</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {typeList.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleDishType(d.key)}
                className={`px-3 py-1.5 rounded-full text-sm border transition active:scale-95 ${
                  dishTypes.includes(d.key)
                    ? "bg-amber-100 text-amber-900 border-amber-400 ring-2 ring-amber-300"
                    : "bg-white text-zinc-700 border-zinc-300 hover:border-amber-400"
                }`}
              >
                {d.emoji} {d.label}
              </button>
            ))}
          </div>
          {dishTypes.includes("other") && (
            <input
              value={dishTypeOther}
              onChange={(e) => setDishTypeOther(e.target.value.slice(0, 20))}
              placeholder="具体是啥？比如 关东煮、肠粉、油泼面…"
              maxLength={20}
              className="mt-3 w-full px-3 py-2 rounded-lg border border-amber-300 bg-amber-50/40 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <label className="block">
          <span className="text-sm font-medium">{categoryMeta(primary).nameLabel}</span>
          <input
            value={restaurant}
            onChange={(e) => setRestaurant(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder={categoryMeta(primary).namePlaceholder}
            maxLength={60}
          />
          <p className="text-xs text-zinc-400 mt-1">同名同类自动归到一个合集</p>
        </label>
      </div>

      {categoryHasLocation(primary) && (
        <div className="bg-white rounded-2xl p-5 border border-zinc-200">
          <label className="block">
            <span className="text-sm font-medium">
              位置
              <span className="text-xs text-zinc-500 ml-2">
                （可选 · 在哪？比如「学校南门」「XX 商场 3 楼」「美团/饿了么」）
              </span>
            </span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value.slice(0, 100))}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
              placeholder="不填也行"
              maxLength={100}
            />
          </label>
        </div>
      )}

      {categoryHasOfflineStore(primary) && (
        <div className="bg-white rounded-2xl p-5 border border-zinc-200">
          <p className="text-sm font-medium mb-2">
            有无线下门店
            <span className="text-xs text-zinc-500 ml-2">
              （拖一下 · 这家外卖在外面有没有实体店）
            </span>
          </p>
          <OfflineStorePicker value={offlineStore} onChange={setOfflineStore} />
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <label className="block">
          <span className="text-sm font-medium">
            {categoryMeta(primary).priceLabel}（¥）
          </span>
          <input
            value={avgPrice}
            onChange={(e) =>
              setAvgPrice(
                e.target.value
                  .replace(/[—–~～]/g, "-")
                  .replace(/[^\d.-]/g, "")
                  .slice(0, 12)
              )
            }
            inputMode="text"
            className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder="比如 68，区间写 50-100"
          />
        </label>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium">
            图片
            <span className="text-xs text-zinc-500 ml-2">
              最多 9 张 · 可拖动排序 · 第一张当封面 · Ctrl+V 直接粘贴截图
            </span>
          </p>
          <span className="text-xs text-zinc-400">
            {images.length}/9
          </span>
        </div>
        <div className="flex gap-2 flex-wrap mb-2">
          {images.map((src, i) => (
            <div
              key={src + i}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) moveImage(dragIdx, i);
                setDragIdx(null);
              }}
              onDragEnd={() => setDragIdx(null)}
              className={`relative group ${dragIdx === i ? "opacity-40" : ""}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="h-20 w-20 object-cover rounded-lg cursor-move ring-1 ring-zinc-200"
              />
              {i === 0 && (
                <span className="absolute -top-1.5 -left-1.5 bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow">
                  封面
                </span>
              )}
              <button
                type="button"
                onClick={() => setImages((cur) => cur.filter((_, idx) => idx !== i))}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black/70 text-white text-xs"
              >
                ×
              </button>
              {/* Mobile-friendly reorder arrows */}
              <div className="absolute inset-x-0 bottom-0 flex justify-between opacity-0 group-hover:opacity-100 transition bg-black/40 rounded-b-lg">
                <button
                  type="button"
                  onClick={() => moveImage(i, i - 1)}
                  disabled={i === 0}
                  className="text-white text-xs px-1.5 disabled:opacity-30"
                  aria-label="向前"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={() => moveImage(i, i + 1)}
                  disabled={i === images.length - 1}
                  className="text-white text-xs px-1.5 disabled:opacity-30"
                  aria-label="向后"
                >
                  ▶
                </button>
              </div>
            </div>
          ))}
          {images.length < 9 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="h-20 w-20 rounded-lg border-2 border-dashed border-zinc-300 flex items-center justify-center text-zinc-400 hover:border-amber-400 hover:text-amber-500"
            >
              {uploading ? "..." : "+"}
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium mb-3">
          评分
          <span className="text-xs text-zinc-500 ml-2">
            从拉完了到夯，可拖可点
          </span>
        </p>
        <div className="flex flex-col gap-4">
          {ratingDimsForCategory(primary).map((dim) => (
            <div key={dim.key}>
              <p className="text-sm text-zinc-600 mb-1.5">{dim.label}</p>
              <RatingPicker
                value={ratings[dim.key]}
                onChange={(v) =>
                  setRatings((cur) => ({ ...cur, [dim.key]: v }))
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium">个人感受</span>
          <button
            type="button"
            onClick={() => setShowEmoji((v) => !v)}
            className="text-xs text-amber-600 hover:text-amber-700 flex items-center gap-1"
          >
            🍜 emoji
          </button>
        </div>
        <textarea
          ref={bodyRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={6}
          maxLength={3000}
          className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
          placeholder="想夸就夸，想骂就骂。"
        />
        {showEmoji && (
          <div className="mt-2">
            <EmojiPicker onPick={insertEmojiToBody} />
          </div>
        )}
        <p className="text-[11px] text-zinc-400 mt-1">
          已写 {body.length} 字 · 草稿会自动保存
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium mb-2">
          标签
          <span className="text-xs text-zinc-500 ml-2">
            （回车/逗号添加 · 下方点你建过的标签直接用 · 最多 10 个）
          </span>
        </p>
        <TagInput value={tags} onChange={setTags} max={10} />
      </div>

      <label className="flex items-center gap-2 px-4 py-3 bg-white rounded-2xl border border-zinc-200 cursor-pointer hover:border-amber-300">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
          className="w-4 h-4 accent-amber-500"
        />
        <span className="text-sm">
          🕵️ 匿名发表
          <span className="text-xs text-zinc-500 ml-2">
            （别人只看到「匿名食客」，怕得罪老板时用）
          </span>
        </span>
      </label>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="py-3 rounded-2xl bg-amber-500 text-white font-bold text-lg hover:bg-amber-600 disabled:opacity-50"
      >
        {submitting ? "发布中..." : "发布测评"}
      </button>

      {nudgeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
          onClick={() => setNudgeOpen(false)}
        >
          <div
            className="bg-white rounded-2xl p-5 w-[90%] max-w-md shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-1">想多说一句？</h3>
            <p className="text-sm text-zinc-500 mb-4">
              这条目前是「快评」。多写几句别人会更买账。点一个模板把它填进来。
            </p>
            <div className="flex flex-col gap-2 mb-4">
              {NUDGE_TEMPLATES.map((t) => (
                <button
                  type="button"
                  key={t.label}
                  onClick={() => applyTemplate(t.insert)}
                  className="text-left px-3 py-2 rounded-lg border border-zinc-200 hover:border-amber-400 hover:bg-amber-50 text-sm"
                >
                  💭 {t.label}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setNudgeOpen(false);
                  doSubmit();
                }}
                className="px-4 py-1.5 rounded-full text-zinc-600 hover:bg-zinc-100 text-sm"
              >
                就这样发
              </button>
              <button
                type="button"
                onClick={() => setNudgeOpen(false)}
                className="px-5 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium hover:bg-amber-600"
              >
                继续写
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
