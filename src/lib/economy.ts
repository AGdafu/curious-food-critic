// 好奇平台统一积分经济。所有可调数值集中在这里，改这一处即可。
// 签到规则与游戏厅(curious-arcade/src/lib/account/economy.ts、checkin.ts)保持一致，
// 因为是同一个钱包：在门户签到拿的分，进游戏厅照样能用。

// —— 签到 ——（与游戏厅锁定值一致：日常 +10、连签满 7 天 +50）
export const DAILY_REWARD = 10;
export const WEEKLY_BONUS = 50;
export const STREAK_CYCLE = 7;

// —— foodie 行为发分 ——
export const REVIEW_REWARD = 5; // 发布一篇测评（每篇只发一次）
export const LIKE_REWARD = 1; // 测评被点赞 → 作者得分（每个赞只发一次）

// —— 初始余额 —— 新老用户都从 0 开始，首次签到即 +10（与游戏厅一致）。
export const START_POINTS = 0;

// 统一按中国时间(UTC+8)判定「今天」，与同学所在时区一致，
// 不受阿里云服务器本身时区设置影响（避免跨零点误判连签）。
const CN_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 当前（或给定时刻）的中国日期 YYYY-MM-DD。 */
export function dateKey(now: number = Date.now()): string {
  const d = new Date(now + CN_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 给定日期 key 的前一天 key。 */
function previousKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) - 24 * 60 * 60 * 1000);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** 第 streak 天签到能领多少积分（每满 7 天给一次丰厚奖励）。streak 从 1 起。 */
export function checkinReward(streak: number): number {
  return streak > 0 && streak % STREAK_CYCLE === 0 ? WEEKLY_BONUS : DAILY_REWARD;
}

/** 签到状态快照（与 users 表的 checkin_* 字段一一对应）。 */
export interface CheckinState {
  lastDate: string | null;
  streak: number;
  totalDays: number;
}

export interface CheckinOutcome {
  /** 今天是否已签到。 */
  alreadyDone: boolean;
  /** 签到后达成的连续天数（已签到则为当前值）。 */
  streak: number;
  /** 本次可领 / 已领积分（已签到为 0）。 */
  reward: number;
  /** 是否第 7 天的丰厚奖励。 */
  isBonus: boolean;
  /** 应用后的签到态（alreadyDone 时即原态）。 */
  next: CheckinState;
}

/** 纯函数计算「现在签到会发生什么」。调用方负责把 reward / next 落库。 */
export function computeCheckin(
  state: CheckinState,
  today: string = dateKey(),
): CheckinOutcome {
  if (state.lastDate === today) {
    return { alreadyDone: true, streak: state.streak, reward: 0, isBonus: false, next: state };
  }
  // 上次签到正好是昨天 → 连签延续；否则断签从 1 重新计。
  const continuing = state.lastDate === previousKey(today);
  const streak = continuing ? state.streak + 1 : 1;
  const reward = checkinReward(streak);
  return {
    alreadyDone: false,
    streak,
    reward,
    isBonus: reward === WEEKLY_BONUS,
    next: { lastDate: today, streak, totalDays: state.totalDays + 1 },
  };
}
