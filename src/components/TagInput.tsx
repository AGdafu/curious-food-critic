"use client";

import { useState, useEffect } from "react";

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
};

// 本设备记住用过/自创的标签，下次测评点一下直接用。
const HISTORY_KEY = "curious-foodie:tag-history";
const HISTORY_MAX = 60;
const SUGGEST_MAX = 12;

function normalize(s: string): string {
  return s.trim().replace(/^#+/, "").replace(/\s+/g, "").slice(0, 30);
}

function loadHistory(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
}

function saveHistory(list: string[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
  } catch {
    /* quota or sandboxed — silent */
  }
}

export function TagInput({ value, onChange, max = 10 }: Props) {
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  function remember(tag: string) {
    setHistory((cur) => {
      const next = [tag, ...cur.filter((t) => t !== tag)].slice(0, HISTORY_MAX);
      saveHistory(next);
      return next;
    });
  }

  // 加一个标签：去重、限量，同时记进本设备历史。
  function add(raw: string) {
    const t = normalize(raw);
    if (!t) return;
    if (value.includes(t)) return;
    if (value.length >= max) return;
    onChange([...value, t]);
    remember(t);
  }

  function commitDraft() {
    add(draft);
    setDraft("");
  }

  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  // 搜索栏：打一个字就跳出所有「包含」这个字的历史标签（子串匹配）。
  // 没打字时直接列最近用过的，方便点选。
  const draftNorm = normalize(draft).toLowerCase();
  const suggestions = history
    .filter((t) => !value.includes(t))
    .filter((t) => (draftNorm ? t.toLowerCase().includes(draftNorm) : true))
    .slice(0, SUGGEST_MAX);

  const canCreate =
    draftNorm.length > 0 &&
    !value.includes(normalize(draft)) &&
    !history.some((t) => t.toLowerCase() === draftNorm);

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {value.map((t, i) => (
          <span
            key={t + i}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-sm border border-sky-200"
          >
            #{t}
            <button
              type="button"
              onClick={() => remove(i)}
              className="text-sky-600 hover:text-sky-900 -mr-1"
              aria-label="删除标签"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      {value.length < max && (
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "," || e.key === " ") {
              e.preventDefault();
              commitDraft();
            } else if (e.key === "Backspace" && !draft && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={commitDraft}
          maxLength={30}
          placeholder="打几个字找已有标签，或回车自创新标签..."
          className="w-full px-3 py-1.5 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
        />
      )}
      {value.length < max && (canCreate || suggestions.length > 0) && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {canCreate && (
            // onMouseDown preventDefault: 别让 input 失焦触发 onBlur 抢先提交
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                add(draft);
                setDraft("");
              }}
              className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-sm border border-amber-300 hover:bg-amber-200"
            >
              ＋ 自创「{normalize(draft)}」
            </button>
          )}
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                add(t);
                setDraft("");
              }}
              className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-sm border border-zinc-200 hover:border-sky-300 hover:bg-sky-50"
            >
              #{t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
