"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { CATEGORIES, categoryMeta } from "@/lib/categories";
import type { PkBattle, PkOption, SpinCandidate } from "@/lib/queries";

type OptionDraft = { name: string; category: string; restaurantId: string | null };

const emptyOption = (): OptionDraft => ({
  name: "",
  category: "restaurant",
  restaurantId: null,
});

type Props = {
  initialBattles: PkBattle[];
  candidates: SpinCandidate[];
  canPost: boolean;
  meId: string | null;
};

export function PkArena({ initialBattles, candidates, canPost, meId }: Props) {
  const [battles, setBattles] = useState<PkBattle[]>(initialBattles);
  const [showCreate, setShowCreate] = useState(false);
  const [opts, setOpts] = useState<OptionDraft[]>([emptyOption(), emptyOption()]);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/pk", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setBattles(d.battles ?? []);
    }
  }, []);

  // Keep latest "creating" flag in a ref so the poll can read it without re-binding.
  const showCreateRef = useRef(showCreate);
  showCreateRef.current = showCreate;
  // After a vote, pause polling briefly so the server has time to commit and we
  // don't overwrite the optimistic state with stale numbers.
  const pauseUntilRef = useRef(0);

  // Live-refresh battles so votes from other people show up without a reload.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (showCreateRef.current) return; // don't disturb the create form
      if (Date.now() < pauseUntilRef.current) return; // just voted
      reload();
    }, 3000);
    return () => clearInterval(timer);
  }, [reload]);

  function addOption() {
    if (opts.length < 8) setOpts((prev) => [...prev, emptyOption()]);
  }

  function removeOption(i: number) {
    if (opts.length > 2) setOpts((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateOption(i: number, update: Partial<OptionDraft>) {
    setOpts((prev) =>
      prev.map((o, idx) => (idx === i ? { ...o, ...update } : o))
    );
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const filled = opts
      .map((o) => ({ ...o, name: o.name.trim() }))
      .filter((o) => o.name);
    if (filled.length < 2) return setErr("至少填 2 个选项");
    const names = filled.map((o) => o.name);
    if (new Set(names).size < names.length) return setErr("选项名字不能重复");
    setBusy(true);
    const res = await fetch("/api/pk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        options: filled.map((o) => ({
          name: o.name,
          category: o.category,
          restaurant_id: o.restaurantId,
        })),
        title: title.trim() || undefined,
      }),
    });
    setBusy(false);
    if (res.ok) {
      setOpts([emptyOption(), emptyOption()]);
      setTitle("");
      setShowCreate(false);
      reload();
    } else {
      const d = await res.json().catch(() => ({}));
      setErr(d.error ?? "创建失败");
    }
  }

  async function vote(battleId: string, optionId: string) {
    if (!canPost) return;
    pauseUntilRef.current = Date.now() + 2500; // hold polling until the vote commits
    setBattles((prev) =>
      prev.map((b) => {
        if (b.id !== battleId || b.my_choice === optionId) return b;
        const options = b.options.map((o) => {
          let votes = o.votes;
          if (o.id === b.my_choice) votes = Math.max(0, votes - 1);
          if (o.id === optionId) votes += 1;
          return { ...o, votes };
        });
        return {
          ...b,
          options,
          my_choice: optionId,
          total: options.reduce((s, o) => s + o.votes, 0),
        };
      })
    );
    const res = await fetch("/api/pk/vote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ battle_id: battleId, option_id: optionId }),
    });
    if (!res.ok) reload();
  }

  async function del(id: string) {
    if (!confirm("删除这个 PK？")) return;
    const res = await fetch(`/api/pk/${id}`, { method: "DELETE" });
    if (res.ok) setBattles((p) => p.filter((b) => b.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Create */}
      {canPost && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-white font-medium hover:bg-amber-600"
            >
              ＋ 发起一场 PK
            </button>
          ) : (
            <form onSubmit={create} className="flex flex-col gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={40}
                placeholder="标题（可选）比如「夜宵之王」「可乐谁更顶」"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm"
              />

              <div className="flex flex-col gap-2">
                {opts.map((opt, i) => (
                  <OptionEditor
                    key={i}
                    index={i}
                    value={opt}
                    candidates={candidates}
                    canRemove={opts.length > 2}
                    onNameChange={(name) => {
                      const match = candidates.find(
                        (c) => c.name === name.trim()
                      );
                      if (match) {
                        updateOption(i, {
                          name: match.name,
                          category: match.category,
                          restaurantId: match.id,
                        });
                      } else {
                        updateOption(i, { name, restaurantId: null });
                      }
                    }}
                    onCategoryChange={(category) =>
                      updateOption(i, { category, restaurantId: null })
                    }
                    onRemove={() => removeOption(i)}
                  />
                ))}
              </div>

              {opts.length < 8 && (
                <button
                  type="button"
                  onClick={addOption}
                  className="text-sm text-amber-600 hover:text-amber-700 text-left"
                >
                  ＋ 添加选项（最多 8 个）
                </button>
              )}

              <p className="text-xs text-zinc-400">
                可以直接打名字，也能从测评过的地方里选（自动补全）。
              </p>
              {err && <p className="text-sm text-red-500">{err}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setErr("");
                    setOpts([emptyOption(), emptyOption()]);
                    setTitle("");
                  }}
                  className="px-4 py-1.5 rounded-full text-zinc-600 hover:bg-zinc-100 text-sm"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium disabled:opacity-50"
                >
                  开战
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Battles */}
      {battles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          <p className="text-4xl mb-2">⚔️</p>
          <p>还没有 PK。{canPost ? "发起第一场吧！" : "登录后可以发起 PK。"}</p>
        </div>
      ) : (
        battles.map((b) => (
          <BattleCard
            key={b.id}
            battle={b}
            canPost={canPost}
            isMine={!!meId && meId === b.creator_id}
            onVote={vote}
            onDelete={del}
          />
        ))
      )}
    </div>
  );
}

function OptionEditor({
  index,
  value,
  candidates,
  canRemove,
  onNameChange,
  onCategoryChange,
  onRemove,
}: {
  index: number;
  value: OptionDraft;
  candidates: SpinCandidate[];
  canRemove: boolean;
  onNameChange: (name: string) => void;
  onCategoryChange: (cat: string) => void;
  onRemove: () => void;
}) {
  const listId = `pk-opt-${index}`;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-zinc-400 w-5 text-right flex-shrink-0">
        {index + 1}.
      </span>
      <input
        list={listId}
        value={value.name}
        onChange={(e) => onNameChange(e.target.value)}
        maxLength={40}
        placeholder={`选项 ${index + 1}`}
        className="flex-1 px-2.5 py-2 rounded-lg border border-zinc-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
      />
      <datalist id={listId}>
        {candidates.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>
      <select
        value={value.category}
        onChange={(e) => onCategoryChange(e.target.value)}
        disabled={!!value.restaurantId}
        className="px-2 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-600 focus:outline-none disabled:opacity-60"
      >
        {CATEGORIES.map((c) => (
          <option key={c.key} value={c.key}>
            {c.emoji} {c.short}
          </option>
        ))}
      </select>
      {canRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="text-zinc-400 hover:text-red-500 text-lg leading-none px-1"
          aria-label="删除选项"
        >
          ×
        </button>
      ) : (
        <span className="w-6" />
      )}
    </div>
  );
}

function BattleCard({
  battle,
  canPost,
  isMine,
  onVote,
  onDelete,
}: {
  battle: PkBattle;
  canPost: boolean;
  isMine: boolean;
  onVote: (battleId: string, optionId: string) => void;
  onDelete: (id: string) => void;
}) {
  const { options, total, my_choice } = battle;
  const voted = my_choice !== null;

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 p-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-2 gap-2">
        <h2 className="text-base font-bold leading-snug">{battle.title}</h2>
        {isMine && (
          <button
            onClick={() => onDelete(battle.id)}
            className="flex-shrink-0 text-xs text-red-400 hover:text-red-600"
          >
            删除
          </button>
        )}
      </div>

      {/* Creator */}
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-base leading-none">
          {battle.creator_avatar_emoji ?? "👤"}
        </span>
        <span className="text-sm font-medium text-zinc-700">
          {battle.creator_nickname}
        </span>
        <span className="text-xs text-zinc-400">发起了这场 PK</span>
      </div>

      {/* Options */}
      <div className="flex flex-col gap-2">
        {options.map((opt) => (
          <OptionButton
            key={opt.id}
            opt={opt}
            total={total}
            chosen={my_choice === opt.id}
            voted={voted}
            disabled={!canPost}
            onClick={() => onVote(battle.id, opt.id)}
          />
        ))}
      </div>

      <p className="mt-3 text-xs text-zinc-400 text-center">
        共 {total} 票
        {voted && " · 已投票（可改）"}
        {!voted && canPost && " · 点一个选项投票"}
        {!voted && !canPost && " · 登录后可投票"}
      </p>
    </div>
  );
}

function OptionButton({
  opt,
  total,
  chosen,
  voted,
  disabled,
  onClick,
}: {
  opt: PkOption;
  total: number;
  chosen: boolean;
  voted: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
  const m = categoryMeta(opt.category);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`relative w-full text-left px-3 py-2.5 rounded-xl border transition overflow-hidden active:scale-[0.99] disabled:cursor-default ${
        chosen
          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
          : "border-zinc-200 hover:border-amber-300 bg-white"
      }`}
    >
      {/* Vote bar background */}
      {voted && (
        <div
          className={`absolute inset-y-0 left-0 rounded-xl transition-all duration-500 ${
            chosen ? "bg-amber-100" : "bg-zinc-100"
          }`}
          style={{ width: `${pct}%` }}
        />
      )}
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg leading-none flex-shrink-0">{m.emoji}</span>
          <span className="font-medium text-sm truncate">
            {opt.name}
            {chosen && " ✓"}
          </span>
        </div>
        {voted ? (
          <span
            className={`text-sm font-bold tabular-nums flex-shrink-0 ${
              chosen ? "text-amber-600" : "text-zinc-500"
            }`}
          >
            {pct}%&nbsp;·&nbsp;{opt.votes}票
          </span>
        ) : (
          <span className="text-xs text-zinc-400 flex-shrink-0">点我投票</span>
        )}
      </div>
    </button>
  );
}
