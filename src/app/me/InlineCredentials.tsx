"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Mode = null | "nickname" | "pin";

export function InlineCredentials({ currentNickname }: { currentNickname: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [newNickname, setNewNickname] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function close() {
    setMode(null);
    setMsg(null);
    setNewNickname("");
    setNewPin("");
    setConfirmPin("");
    setCurrentPin("");
  }

  async function submit() {
    setMsg(null);
    if (currentPin.length !== 4) return setMsg("请输入当前 4 位 PIN");
    if (mode === "nickname") {
      if (!newNickname.trim()) return setMsg("新昵称不能为空");
      if (newNickname === currentNickname) return setMsg("新昵称和现在一样");
    }
    if (mode === "pin") {
      if (newPin.length !== 4) return setMsg("新 PIN 必须 4 位数字");
      if (newPin !== confirmPin) return setMsg("两次输入的 PIN 不一致");
    }
    setBusy(true);
    const res = await fetch("/api/profile/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_pin: currentPin,
        new_nickname: mode === "nickname" ? newNickname.trim() : undefined,
        new_pin: mode === "pin" ? newPin : undefined,
      }),
    });
    setBusy(false);
    if (res.ok) {
      close();
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMsg(data.error ?? "失败");
    }
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode("nickname")}
          className="text-xs text-zinc-400 hover:text-amber-600 underline-offset-2 hover:underline"
        >
          ✏️ 改名
        </button>
        <span className="text-zinc-300">·</span>
        <button
          type="button"
          onClick={() => setMode("pin")}
          className="text-xs text-zinc-400 hover:text-amber-600 underline-offset-2 hover:underline"
        >
          🔑 改 PIN
        </button>
      </div>

      {mode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={close}>
          <div
            className="bg-white rounded-2xl p-5 w-[90%] max-w-sm shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-3">
              {mode === "nickname" ? "改昵称" : "改 PIN"}
            </h3>
            <div className="flex flex-col gap-3">
              {mode === "nickname" && (
                <label className="block">
                  <span className="block text-xs text-zinc-600 mb-1">新昵称</span>
                  <input
                    autoFocus
                    value={newNickname}
                    onChange={(e) => setNewNickname(e.target.value.trim())}
                    placeholder={`当前：${currentNickname}`}
                    maxLength={20}
                    className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <p className="text-[11px] text-zinc-400 mt-1">
                    老贴自动显示新名；同学用旧名找你也能找到（旧名变成别名）
                  </p>
                </label>
              )}
              {mode === "pin" && (
                <>
                  <label className="block">
                    <span className="block text-xs text-zinc-600 mb-1">新 PIN（4 位数字）</span>
                    <input
                      autoFocus
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      inputMode="numeric"
                      placeholder="0000"
                      className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm tracking-widest"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-zinc-600 mb-1">再输一遍确认</span>
                    <input
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      inputMode="numeric"
                      placeholder="0000"
                      className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm tracking-widest"
                    />
                  </label>
                </>
              )}
              <label className="block">
                <span className="block text-xs text-zinc-600 mb-1">当前 PIN（校验身份）</span>
                <input
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  inputMode="numeric"
                  placeholder="你登录用的那个"
                  className="w-full border border-zinc-300 rounded-lg px-3 py-2 text-sm tracking-widest"
                />
              </label>
              {msg && <p className="text-xs text-red-600">{msg}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={close}
                  className="px-4 py-1.5 rounded-full text-zinc-600 hover:bg-zinc-100 text-sm"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy}
                  className="px-5 py-1.5 rounded-full bg-amber-500 text-white text-sm font-medium hover:bg-amber-600 disabled:opacity-50"
                >
                  {busy ? "保存中..." : "保存"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
