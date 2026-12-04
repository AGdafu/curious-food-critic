"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserProfile } from "@/lib/queries";
import { AvatarPicker } from "@/components/AvatarPicker";

const GENDER_PRESETS = [
  "男",
  "女",
  "哈基米",
  "奶龙",
  "鼠鼠我啊",
  "卡皮巴拉",
  "NPC",
  "保密",
];

type Props = { user: UserProfile };

export function ProfileForm({ user }: Props) {
  const router = useRouter();
  const [avatarEmoji, setAvatarEmoji] = useState<string | null>(user.avatar_emoji);
  const [birthday, setBirthday] = useState(user.birthday ?? "");
  const [gender, setGender] = useState(user.gender ?? "");
  const [customGender, setCustomGender] = useState(
    user.gender && !GENDER_PRESETS.includes(user.gender) ? user.gender : ""
  );
  const [genderMode, setGenderMode] = useState<"preset" | "custom">(
    user.gender && !GENDER_PRESETS.includes(user.gender) ? "custom" : "preset"
  );
  const [bio, setBio] = useState(user.bio ?? "");
  const [mbti, setMbti] = useState(user.mbti ?? "");
  const [favFood, setFavFood] = useState(user.favorite_food ?? "");
  const [avoidFood, setAvoidFood] = useState(user.avoid_food ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const finalGender =
      genderMode === "custom" ? customGender.trim() : gender;
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        birthday,
        gender: finalGender,
        bio,
        mbti,
        favorite_food: favFood,
        avoid_food: avoidFood,
        avatar_emoji: avatarEmoji,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setMsg("✅ 已保存");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMsg("❌ " + (data.error ?? "保存失败"));
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="头像 emoji">
        <AvatarPicker
          value={avatarEmoji}
          nickname={user.nickname}
          onChange={setAvatarEmoji}
        />
      </Field>

      <Field label="生日">
        <input
          type="date"
          value={birthday}
          onChange={(e) => setBirthday(e.target.value)}
          className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
        />
        <p className="text-xs text-zinc-400 mt-1">年龄会自动算，不用单独填</p>
      </Field>

      <Field label="性别 / 身份认同">
        <div className="flex flex-wrap gap-2">
          {GENDER_PRESETS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGenderMode("preset");
                setGender(g);
              }}
              className={`px-3 py-1 rounded-full text-sm border ${
                genderMode === "preset" && gender === g
                  ? "bg-amber-500 text-white border-amber-500"
                  : "bg-white text-zinc-700 border-zinc-300 hover:border-amber-400"
              }`}
            >
              {g}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setGenderMode("custom")}
            className={`px-3 py-1 rounded-full text-sm border ${
              genderMode === "custom"
                ? "bg-amber-500 text-white border-amber-500"
                : "bg-white text-zinc-700 border-zinc-300 hover:border-amber-400"
            }`}
          >
            其他（自填）
          </button>
        </div>
        {genderMode === "custom" && (
          <input
            value={customGender}
            onChange={(e) => setCustomGender(e.target.value)}
            placeholder="自己写一个，比如 旅行者、刻晴老婆..."
            maxLength={20}
            className="mt-2 w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
          />
        )}
      </Field>

      <Field label="一句话简介">
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={140}
          rows={2}
          placeholder="例如：拒绝香菜联盟"
          className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm resize-none"
        />
        <p className="text-xs text-zinc-400 mt-1">{bio.length} / 140</p>
      </Field>

      <Field label="MBTI（选填）">
        <input
          value={mbti}
          onChange={(e) =>
            setMbti(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))
          }
          placeholder="比如 INFP"
          className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm tracking-widest"
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="最爱的菜">
          <input
            value={favFood}
            onChange={(e) => setFavFood(e.target.value)}
            maxLength={60}
            placeholder="麻辣香锅、小笼包..."
            className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
          />
        </Field>
        <Field label="忌口 / 不吃">
          <input
            value={avoidFood}
            onChange={(e) => setAvoidFood(e.target.value)}
            maxLength={60}
            placeholder="香菜、内脏..."
            className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
          />
        </Field>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-full bg-amber-500 text-white font-medium hover:bg-amber-600 disabled:opacity-50"
        >
          {saving ? "保存中..." : "保存"}
        </button>
        {msg && <span className="text-sm">{msg}</span>}
      </div>
    </form>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-zinc-700 mb-1">
        {label}
      </span>
      {children}
    </label>
  );
}
