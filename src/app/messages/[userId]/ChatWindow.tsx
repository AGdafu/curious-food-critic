"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { OnlineDot } from "@/components/OnlineDot";
import { isOnline } from "@/lib/online";
import type { Message } from "@/lib/queries";

type Partner = { id: string; nickname: string; avatar_emoji: string | null };

// Local view-model: a Message plus optimistic-send bookkeeping.
type ChatMessage = Message & { pending?: boolean; failed?: boolean };

type Props = {
  meId: string;
  partner: Partner;
  initialMessages: Message[];
  initialReadThrough: string | null;
  partnerLastSeen: string | null;
};

export function ChatWindow({
  meId,
  partner,
  initialMessages,
  initialReadThrough,
  partnerLastSeen,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  // How far the partner has read *my* messages (MAX read_at). Anything I sent
  // at/before this counts as 已读.
  const [readThrough, setReadThrough] = useState<string | null>(initialReadThrough);
  const [lastSeen, setLastSeen] = useState<string | null>(partnerLastSeen);
  const [online, setOnline] = useState(() => isOnline(partnerLastSeen));
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Newest *confirmed* (non-pending) message timestamp — drives the incremental
  // `?after=` query. Optimistic rows use the client clock, so they must be
  // excluded or they'd corrupt the cursor and skip real messages.
  const lastTsRef = useRef(initialMessages.at(-1)?.created_at ?? "");
  useEffect(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m.pending && !m.failed) {
        lastTsRef.current = m.created_at;
        break;
      }
    }
  }, [messages]);

  // Re-derive the online pill on a timer so it expires on its own even when no
  // poll changes `lastSeen` (e.g. the partner closed their tab).
  useEffect(() => {
    const tick = () => setOnline(isOnline(lastSeen));
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [lastSeen]);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Incremental poll: pull messages at/after our newest confirmed one, dedupe,
  // and refresh read-receipt + partner online state.
  const fetchNew = useCallback(async () => {
    try {
      const after = lastTsRef.current;
      const qs = after ? `?after=${encodeURIComponent(after)}` : "";
      const res = await fetch(`/api/messages/${encodeURIComponent(partner.id)}${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.readThrough !== undefined) setReadThrough(data.readThrough);
      if (data.partnerLastSeen !== undefined) setLastSeen(data.partnerLastSeen);
      const incoming: Message[] = data.messages ?? [];
      if (incoming.length === 0) return;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const add = incoming.filter((m) => !seen.has(m.id));
        return add.length ? [...prev, ...add] : prev;
      });
    } catch {
      // silent — next poll retries
    }
  }, [partner.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchNew();
    }, 2000);
    return () => clearInterval(timer);
  }, [fetchNew]);

  // Fire a message optimistically: show the bubble now, reconcile on the server
  // reply, mark failed if it never lands.
  const doSend = useCallback(
    async (body: string) => {
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const optimistic: ChatMessage = {
        id: tempId,
        sender_id: meId,
        sender_nickname: "",
        sender_avatar_emoji: null,
        receiver_id: partner.id,
        body,
        created_at: new Date().toISOString(),
        read_at: null,
        pending: true,
      };
      setMessages((prev) => [...prev, optimistic]);

      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ receiver_id: partner.id, body }),
        });
        if (res.ok) {
          const real = (await res.json()) as { id: string; created_at: string };
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempId
                ? { ...m, id: real.id, created_at: real.created_at, pending: false }
                : m
            )
          );
          fetchNew();
        } else {
          const err = await res.json().catch(() => ({}));
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m))
          );
          if (err?.error) alert(err.error);
        }
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m))
        );
      }
    },
    [meId, partner.id, fetchNew]
  );

  function send() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    if (inputRef.current) inputRef.current.style.height = "40px";
    doSend(body);
    inputRef.current?.focus();
  }

  function retry(msg: ChatMessage) {
    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    doSend(msg.body);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  // Index of my latest bubble — only it carries the 已送达/已读 receipt.
  let lastMineIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender_id === meId) {
      lastMineIdx = i;
      break;
    }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-10rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-zinc-200 mb-3">
        <Link href={`/u/${encodeURIComponent(partner.nickname)}`} className="relative flex-shrink-0">
          <Avatar emoji={partner.avatar_emoji} nickname={partner.nickname} size="md" />
          <OnlineDot
            lastSeen={lastSeen}
            className="absolute bottom-0 right-0 ring-2 ring-white"
          />
        </Link>
        <div className="min-w-0">
          <Link
            href={`/u/${encodeURIComponent(partner.nickname)}`}
            className="font-semibold text-zinc-800 hover:text-amber-600 block truncate"
          >
            {partner.nickname}
          </Link>
          <p className={`text-xs ${online ? "text-green-600" : "text-zinc-400"}`}>
            {online ? "● 在线" : "离线"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-3 py-2 pr-1">
        {messages.length === 0 && (
          <p className="text-zinc-400 text-sm text-center mt-10">还没有消息，说个 hi 吧 👋</p>
        )}
        {messages.map((m, i) => {
          const isMe = m.sender_id === meId;
          const isRead = !!readThrough && m.created_at <= readThrough;
          return (
            <div
              key={m.id}
              className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
            >
              {!isMe && (
                <Avatar emoji={m.sender_avatar_emoji} nickname={m.sender_nickname} size="sm" />
              )}
              <div
                className={`flex flex-col max-w-[72%] gap-0.5 ${
                  isMe ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                    isMe
                      ? m.failed
                        ? "bg-rose-500 text-white rounded-br-sm"
                        : `bg-amber-500 text-white rounded-br-sm ${m.pending ? "opacity-70" : ""}`
                      : "bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm"
                  }`}
                >
                  {m.body}
                </div>
                {isMe && m.failed ? (
                  <button
                    onClick={() => retry(m)}
                    className="text-[11px] text-rose-500 hover:underline"
                  >
                    发送失败 · 点击重试
                  </button>
                ) : isMe && i === lastMineIdx ? (
                  <span className="text-[11px] text-zinc-400">
                    {m.pending ? "发送中…" : isRead ? "已读" : "已送达"}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex items-end gap-2 pt-3 border-t border-zinc-200">
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
          }}
          onKeyDown={onKeyDown}
          placeholder="发消息… (Enter 发送，Shift+Enter 换行)"
          className="flex-1 resize-none rounded-xl border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white overflow-hidden"
          style={{ height: "40px" }}
        />
        <button
          onClick={send}
          disabled={!draft.trim()}
          className="flex-shrink-0 px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-medium hover:bg-amber-600 disabled:opacity-40 transition"
        >
          发送
        </button>
      </div>
    </div>
  );
}
