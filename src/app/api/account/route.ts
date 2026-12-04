import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getAccount } from "@/lib/account";

export const runtime = "nodejs";

// 当前登录用户的账户快照（积分 + 签到态）。门户首页 / 游戏厅都读这个。
export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const account = getAccount(session.userId);
  if (!account) {
    // session 里有 userId 但用户已不存在 → 视为失效，让前端重新登录
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  return NextResponse.json(account);
}
