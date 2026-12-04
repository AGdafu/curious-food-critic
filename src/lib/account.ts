// 好奇平台统一账户的服务端读写。积分的唯一权威存储 = users 表 + points_ledger 流水。
// 门户签到、写测评/被赞发分、游戏厅(/arcade)输赢续充，最终都落到这里。
import { getDb, uuid, type DbUser } from "@/lib/db";
import {
  computeCheckin,
  dateKey,
  type CheckinOutcome,
  type CheckinState,
} from "@/lib/economy";

/** 交给客户端 / 游戏厅的账户快照，形状与 arcade 的 PlayerAccount 对齐。 */
export interface PlayerAccount {
  id: string;
  name: string;
  points: number;
  checkin: CheckinState;
}

function toAccount(u: DbUser): PlayerAccount {
  return {
    id: u.id,
    name: u.nickname,
    points: u.points ?? 0,
    checkin: {
      lastDate: u.checkin_last_date ?? null,
      streak: u.checkin_streak ?? 0,
      totalDays: u.checkin_total ?? 0,
    },
  };
}

export function getAccount(userId: string): PlayerAccount | null {
  const db = getDb();
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | DbUser
    | undefined;
  return u ? toAccount(u) : null;
}

/**
 * 加减分（事务 + 流水，余额下限 0）。
 * ref 非空时幂等：同一个 ref 只生效一次（写测评、被赞防刷）。
 * ref 为空时每次都记一笔（游戏厅一次性输赢/续充）。
 */
export function applyPoints(
  userId: string,
  delta: number,
  reason: string,
  ref?: string,
): PlayerAccount | null {
  const db = getDb();
  const tx = db.transaction(() => {
    if (ref) {
      const ins = db
        .prepare(
          "INSERT OR IGNORE INTO points_ledger (id, user_id, delta, reason, ref) VALUES (?, ?, ?, ?, ?)",
        )
        .run(uuid(), userId, delta, reason, ref);
      if (ins.changes === 0) return; // 同 ref 已发过 → 幂等跳过
    } else {
      db.prepare(
        "INSERT INTO points_ledger (id, user_id, delta, reason, ref) VALUES (?, ?, ?, ?, NULL)",
      ).run(uuid(), userId, delta, reason);
    }
    db.prepare("UPDATE users SET points = max(0, points + ?) WHERE id = ?").run(
      delta,
      userId,
    );
  });
  tx();
  return getAccount(userId);
}

/** 仅在 ref 从未发过时发分（写测评/被赞防刷）。带 ref 的 applyPoints 的语义别名。 */
export function awardOnce(
  userId: string,
  delta: number,
  reason: string,
  ref: string,
): void {
  applyPoints(userId, delta, reason, ref);
}

export interface CheckinResult extends CheckinOutcome {
  account: PlayerAccount;
}

/** 执行每日签到（幂等：同一天重复点只发一次）。返回结果 + 最新账户。 */
export function doCheckin(
  userId: string,
  today: string = dateKey(),
): CheckinResult | null {
  const db = getDb();
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | DbUser
    | undefined;
  if (!u) return null;

  const state: CheckinState = {
    lastDate: u.checkin_last_date ?? null,
    streak: u.checkin_streak ?? 0,
    totalDays: u.checkin_total ?? 0,
  };
  const outcome = computeCheckin(state, today);
  if (outcome.alreadyDone) {
    return { ...outcome, account: toAccount(u) };
  }

  const tx = db.transaction(() => {
    // 签到积分走流水，ref 锁到「用户+日期」→ 同一天并发/重复点只发一次
    const ins = db
      .prepare(
        "INSERT OR IGNORE INTO points_ledger (id, user_id, delta, reason, ref) VALUES (?, ?, ?, ?, ?)",
      )
      .run(uuid(), userId, outcome.reward, "checkin", `checkin:${userId}:${today}`);
    if (ins.changes === 0) return; // 这一天已签过（并发兜底）
    db.prepare(
      "UPDATE users SET points = points + ?, checkin_last_date = ?, checkin_streak = ?, checkin_total = ? WHERE id = ?",
    ).run(
      outcome.reward,
      outcome.next.lastDate,
      outcome.next.streak,
      outcome.next.totalDays,
      userId,
    );
  });
  tx();

  const account = getAccount(userId);
  return account ? { ...outcome, account } : null;
}
