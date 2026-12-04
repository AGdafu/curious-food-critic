"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Image from "next/image";
import { Avatar } from "@/components/Avatar";
import { MentionText } from "@/components/MentionText";
import { parseDbTime } from "@/lib/time";

type Comment = {
  id: string;
  user_id: string;
  body: string;
  images: string[];
  created_at: string;
  updated_at: string | null;
  parent_id: string | null;
  user: { nickname: string; avatar_emoji: string | null };
};

const MAX_IMAGES = 3;

function timeAgo(iso: string): string {
  const diff = Date.now() - parseDbTime(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return parseDbTime(iso).toLocaleDateString("zh-CN");
}

type Props = {
  /** Comment on a restaurant's shared wall. */
  restaurantId?: string;
  /** Comment on a single review. Exactly one of restaurantId / reviewId is set. */
  reviewId?: string;
  canPost: boolean;
  meId?: string | null;
};

export function CommentSection({ restaurantId, reviewId, canPost, meId }: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [mentionMap, setMentionMap] = useState<Record<string, string>>({});
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const query = reviewId
    ? `review_id=${reviewId}`
    : `restaurant_id=${restaurantId}`;

  const load = useCallback(async () => {
    const res = await fetch(`/api/comments?${query}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setComments(data.comments ?? []);
      setMentionMap(data.mention_map ?? {});
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  // Upload one or more images (file picker or paste). Reuses /api/upload,
  // capped at MAX_IMAGES total per comment.
  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
      const slots = MAX_IMAGES - images.length;
      if (slots <= 0 || list.length === 0) return;
      setUploading(true);
      const urls: string[] = [];
      for (const f of list.slice(0, slots)) {
        const fd = new FormData();
        fd.append("file", f);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        if (res.ok) {
          const { url } = await res.json();
          if (url) urls.push(url);
        }
      }
      if (urls.length) setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
      setUploading(false);
    },
    [images.length]
  );

  function onPaste(e: React.ClipboardEvent) {
    const files = Array.from(e.clipboardData.files);
    if (files.length) {
      e.preventDefault();
      uploadFiles(files);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && images.length === 0) return;
    setSending(true);
    const finalBody = (
      replyTo ? `@${replyTo.user.nickname} ${body.trim()}` : body.trim()
    ).trim();
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...(reviewId ? { review_id: reviewId } : { restaurant_id: restaurantId }),
        body: finalBody,
        images,
        parent_id: replyTo?.id ?? null,
      }),
    });
    setSending(false);
    if (res.ok) {
      setBody("");
      setImages([]);
      setReplyTo(null);
      load();
    }
  }

  async function del(id: string) {
    if (!confirm("删除这条评论？")) return;
    const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (res.ok) load();
  }

  // Group: root comments + children-by-parent
  const roots = comments.filter((c) => !c.parent_id);
  const childMap = new Map<string, Comment[]>();
  for (const c of comments) {
    if (c.parent_id) {
      if (!childMap.has(c.parent_id)) childMap.set(c.parent_id, []);
      childMap.get(c.parent_id)!.push(c);
    }
  }

  function renderComment(c: Comment, nested = false) {
    const children = childMap.get(c.id) ?? [];
    const isMine = meId && meId === c.user_id;
    return (
      <div key={c.id} className={nested ? "ml-8" : ""}>
        <div className="bg-white border border-zinc-200 rounded-xl p-3">
          <div className="flex items-start justify-between text-xs text-zinc-500 mb-1">
            <div className="flex items-center gap-2">
              <Avatar
                emoji={c.user.avatar_emoji}
                nickname={c.user.nickname}
                size="sm"
              />
              <span className="font-medium text-zinc-700">
                {c.user.nickname}
              </span>
              <span>·</span>
              <span>{timeAgo(c.created_at)}</span>
              {c.updated_at && <span className="text-zinc-400">· 已编辑</span>}
            </div>
            <div className="flex items-center gap-2">
              {canPost && (
                <button
                  onClick={() => setReplyTo(c)}
                  className="text-zinc-500 hover:text-amber-600"
                >
                  回复
                </button>
              )}
              {isMine && (
                <button
                  onClick={() => del(c.id)}
                  className="text-red-500 hover:text-red-600"
                >
                  删除
                </button>
              )}
            </div>
          </div>
          {c.body && (
            <div className="text-sm">
              <MentionText resolve={mentionMap}>{c.body}</MentionText>
            </div>
          )}
          {c.images.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {c.images.map((src, i) => (
                <a key={i} href={src} target="_blank" rel="noreferrer">
                  <Image
                    src={src}
                    alt=""
                    width={88}
                    height={88}
                    className="h-20 w-20 object-cover rounded-lg border border-zinc-200"
                  />
                </a>
              ))}
            </div>
          )}
        </div>
        {children.length > 0 && (
          <div className="mt-2 flex flex-col gap-2">
            {children.map((cc) => renderComment(cc, true))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {canPost ? (
        <form onSubmit={submit} className="bg-white border border-zinc-200 rounded-2xl p-3">
          {replyTo && (
            <div className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded mb-2 flex items-center justify-between">
              <span>回复 @{replyTo.user.nickname}</span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-amber-700 hover:text-amber-900"
              >
                ×
              </button>
            </div>
          )}
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onPaste={onPaste}
            rows={2}
            maxLength={500}
            className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none text-sm"
            placeholder={replyTo ? `回复 @${replyTo.user.nickname}...` : "说两句... 用 @昵称 提到某人，可贴图/粘贴截图"}
          />
          {images.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {images.map((src, i) => (
                <div key={i} className="relative">
                  <Image
                    src={src}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 object-cover rounded-lg border border-zinc-200"
                  />
                  <button
                    type="button"
                    aria-label="移除图片"
                    onClick={() => setImages((p) => p.filter((_, j) => j !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-700 text-white text-xs leading-none flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-between items-center mt-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={images.length >= MAX_IMAGES || uploading}
              className="text-sm text-zinc-500 hover:text-amber-600 disabled:opacity-40"
            >
              {uploading
                ? "上传中…"
                : `📷 图片${images.length ? ` ${images.length}/${MAX_IMAGES}` : ""}`}
            </button>
            <button
              type="submit"
              disabled={sending || (!body.trim() && images.length === 0)}
              className="px-4 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium disabled:opacity-50"
            >
              发送
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) uploadFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </form>
      ) : (
        <p className="text-xs text-zinc-500">登录后可评论</p>
      )}
      {roots.length === 0 ? (
        <p className="text-sm text-zinc-400">还没有评论。</p>
      ) : (
        roots.map((c) => renderComment(c))
      )}
    </div>
  );
}
