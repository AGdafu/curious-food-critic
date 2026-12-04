import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { doCheckin } from "@/lib/account";

export const runtime = "nodejs";

// 每日签到。发分/连签/幂等都在 doCheckin 内部保证，同一天重复 POST 只发一次。
export async function POST() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const result = doCheckin(session.userId);
  if (!result) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  return NextResponse.json(result);
}
