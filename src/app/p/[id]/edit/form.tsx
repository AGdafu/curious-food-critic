"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { RatingPicker } from "@/components/RatingPicker";
import { OfflineStorePicker } from "@/components/OfflineStorePicker";
import { EmojiPicker } from "@/components/EmojiPicker";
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
import { categoryMeta, typeListForCategory, typeSectionLabel } from "@/lib/categories";
import { prepareImageForUpload } from "@/lib/clientImage";

type Ratings = {
  price: RatingValue | null;
  taste: RatingValue | null;
  env: RatingValue | null;
  service: RatingValue | null;
};

type InitialData = {
  avg_price: string;
  ratings: Ratings;
  body: string;
  images: string[];
  tags: string[];
  anonymous: boolean;
  category: string;
  dishTypes: string[];
  dishTypeOther: string | null;
  location: string | null;
  offlineStore: OfflineStoreKey;
};

type Props = {
  reviewId: string;
  restaurantName: string;
  initial: InitialData;
};

export function EditReviewForm({ reviewId, restaurantName, initial }: Props) {
  const router = useRouter();
  const [avgPrice, setAvgPrice] = useState(initial.avg_price);
  const [ratings, setRatings] = useState<Ratings>(initial.ratings);
  const [body, setBody] = useState(initial.body);
  const [images, setImages] = useState<string[]>(initial.images);
  const [anonymous, setAnonymous] = useState(initial.anonymous);
  const [dishTypes, setDishTypes] = useState<string[]>(initial.dishTypes);
  const [dishTypeOther, setDishTypeOther] = useState(initial.dishTypeOther ?? "");
  const [location, setLocation] = useState(initial.location ?? "");
  const [offlineStore, setOfflineStore] = useState<OfflineStoreKey>(
    initial.offlineStore
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const submittingRef = useRef(false);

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    const price = parsePriceInput(avgPrice);
    if (!price) return setError("请填写人均价格（可写区间，如 50-100）");
    const primaryCat = initial.category;
    const activeKeys = new Set(
      ratingDimsForCategory(primaryCat).map((d) => d.key)
    );
    for (const d of ratingDimsForCategory(primaryCat)) {
      if (!ratings[d.key]) return setError(`请给「${d.label}」打分`);
    }
    if (!body.trim()) return setError("请写下你的个人感受");
    // 所有校验通过后再锁定，防止手机双击
    submittingRef.current = true;
    const ratingFor = (k: RatingDimKey) =>
      activeKeys.has(k) ? ratings[k] : INACTIVE_RATING;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          avg_price: price.avgPrice,
          price_text: price.priceText,
          rating_price: ratingFor("price"),
          rating_taste: ratingFor("taste"),
          rating_env: ratingFor("env"),
          rating_service: ratingFor("service"),
          body: body.trim(),
          images,
          anonymous,
          dish_type: dishTypes,
          dish_type_other:
            dishTypes.includes("other") ? dishTypeOther.trim() || null : null,
          location: categoryHasLocation(primaryCat)
            ? location.trim() || null
            : null,
          offline_store: categoryHasOfflineStore(primaryCat)
            ? offlineStore
            : null,
          extra_categories: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "保存失败");
        return;
      }
      router.push(`/p/${reviewId}`);
      router.refresh();
    } catch {
      setError("网络错误");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // 饭店/外卖 → 主食类型；饮品 → 饮料类型；零食 → 零食类型；好物/实体店 → 不显示
  const typeList = typeListForCategory(initial.category);

  function toggleDishType(key: string) {
    setDishTypes((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium">餐厅</p>
        <p className="mt-1 text-lg font-bold">{restaurantName}</p>
        <p className="text-xs text-zinc-400 mt-1">餐厅名不可改</p>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium mb-2">
          分类
          <span className="text-xs text-zinc-500 ml-2">（不可改 · 它决定归到哪个合集）</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {(() => {
            const c = categoryMeta(initial.category);
            return (
              <span
                className={`px-3 py-1.5 rounded-full text-sm border ${c.activeBg} ${c.activeText} ${c.activeBorder} ring-2 ${c.activeRing}`}
              >
                {c.emoji} {c.label}
              </span>
            );
          })()}
        </div>
      </div>

      {categoryHasLocation(initial.category) && (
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

      {categoryHasOfflineStore(initial.category) && (
        <div className="bg-white rounded-2xl p-5 border border-zinc-200">
          <p className="text-sm font-medium mb-3">
            有无线下门店
            <span className="text-xs text-zinc-500 ml-2">（拖一拖，或点标签）</span>
          </p>
          <OfflineStorePicker value={offlineStore} onChange={setOfflineStore} />
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <label className="block">
          <span className="text-sm font-medium">作者估人均（¥）</span>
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
            placeholder="比如 68，区间写 50-100"
            className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </label>
      </div>

      {typeList && (
        <div className="bg-white rounded-2xl p-5 border border-zinc-200">
          <p className="text-sm font-medium mb-2">
            {typeSectionLabel(initial.category)}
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
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium">
            图片
            <span className="text-xs text-zinc-500 ml-2">
              最多 9 张 · 拖动排序 · 第一张当封面 · Ctrl+V 直接粘贴
            </span>
          </p>
          <span className="text-xs text-zinc-400">{images.length}/9</span>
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
              <img src={src} alt="" className="h-20 w-20 object-cover rounded-lg cursor-move ring-1 ring-zinc-200" />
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
              <div className="absolute inset-x-0 bottom-0 flex justify-between opacity-0 group-hover:opacity-100 transition bg-black/40 rounded-b-lg">
                <button type="button" onClick={() => moveImage(i, i - 1)} disabled={i === 0} className="text-white text-xs px-1.5 disabled:opacity-30">◀</button>
                <button type="button" onClick={() => moveImage(i, i + 1)} disabled={i === images.length - 1} className="text-white text-xs px-1.5 disabled:opacity-30">▶</button>
              </div>
            </div>
          ))}
          {images.length < 9 && (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="h-20 w-20 rounded-lg border-2 border-dashed border-zinc-300 flex items-center justify-center text-zinc-400 hover:border-amber-400 hover:text-amber-500">
              {uploading ? "..." : "+"}
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <p className="text-sm font-medium mb-3">评分</p>
        <div className="flex flex-col gap-4">
          {ratingDimsForCategory(initial.category).map((dim) => (
            <div key={dim.key}>
              <p className="text-sm text-zinc-600 mb-1.5">{dim.label}</p>
              <RatingPicker
                value={ratings[dim.key]}
                onChange={(v) => setRatings((cur) => ({ ...cur, [dim.key]: v }))}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-zinc-200">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium">个人感受</span>
          <button type="button" onClick={() => setShowEmoji((v) => !v)} className="text-xs text-amber-600 hover:text-amber-700">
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
        />
        {showEmoji && (
          <div className="mt-2">
            <EmojiPicker onPick={insertEmojiToBody} />
          </div>
        )}
        <p className="text-[11px] text-zinc-400 mt-1">已写 {body.length} 字</p>
      </div>

      <label className="flex items-center gap-2 px-4 py-3 bg-white rounded-2xl border border-zinc-200 cursor-pointer hover:border-amber-300">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
          className="w-4 h-4 accent-amber-500"
        />
        <span className="text-sm">🕵️ 匿名发表</span>
      </label>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => router.push(`/p/${reviewId}`)}
          className="flex-1 py-3 rounded-2xl bg-zinc-100 text-zinc-700 font-bold text-lg hover:bg-zinc-200"
        >
          取消
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 py-3 rounded-2xl bg-amber-500 text-white font-bold text-lg hover:bg-amber-600 disabled:opacity-50"
        >
          {submitting ? "保存中..." : "保存修改"}
        </button>
      </div>
    </form>
  );
}
