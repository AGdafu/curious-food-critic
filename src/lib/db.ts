import Database, { type Database as DatabaseType } from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import sampleReviews from "../../docs/sample-data.json";

const dataDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "app.db");

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL UNIQUE,
  cover_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  avg_price REAL NOT NULL,
  rating_price INTEGER NOT NULL CHECK (rating_price BETWEEN 1 AND 5),
  rating_taste INTEGER NOT NULL CHECK (rating_taste BETWEEN 1 AND 5),
  rating_env INTEGER NOT NULL CHECK (rating_env BETWEEN 1 AND 5),
  rating_service INTEGER NOT NULL CHECK (rating_service BETWEEN 1 AND 5),
  body TEXT NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS reviews_restaurant_idx ON reviews(restaurant_id);
CREATE INDEX IF NOT EXISTS reviews_user_idx ON reviews(user_id);
CREATE INDEX IF NOT EXISTS reviews_created_idx ON reviews(created_at DESC);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  review_id TEXT REFERENCES reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS comments_restaurant_idx ON comments(restaurant_id, created_at);
CREATE INDEX IF NOT EXISTS comments_review_idx ON comments(review_id, created_at);

CREATE TABLE IF NOT EXISTS likes (
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (review_id, user_id)
);
`;

let _db: DatabaseType | null = null;

function colSet(d: DatabaseType, table: string): Set<string> {
  const cols = d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return new Set(cols.map((c) => c.name));
}

function migrate(d: DatabaseType) {
  // users
  {
    const have = colSet(d, "users");
    const add = (col: string, def: string) => {
      if (!have.has(col)) d.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
    };
    add("birthday", "TEXT");
    add("gender", "TEXT");
    add("bio", "TEXT");
    add("mbti", "TEXT");
    add("favorite_food", "TEXT");
    add("avoid_food", "TEXT");
    add("avatar_emoji", "TEXT");
    add("last_seen_at", "TEXT");
    // 好奇平台统一钱包 + 签到状态。游戏厅(/arcade)经 /api/account 共用同一余额，
    // 所以积分的唯一权威存储就在这张 users 表上。加性迁移，老用户默认 0 分、未签到。
    add("points", "INTEGER NOT NULL DEFAULT 0");
    add("checkin_last_date", "TEXT");
    add("checkin_streak", "INTEGER NOT NULL DEFAULT 0");
    add("checkin_total", "INTEGER NOT NULL DEFAULT 0");
  }
  // reviews
  {
    const have = colSet(d, "reviews");
    const add = (col: string, def: string) => {
      if (!have.has(col)) d.exec(`ALTER TABLE reviews ADD COLUMN ${col} ${def}`);
    };
    add("tags", "TEXT NOT NULL DEFAULT '[]'");
    add("anonymous", "INTEGER NOT NULL DEFAULT 0");
    add("updated_at", "TEXT");
    add("dish_type", "TEXT");
    add("dish_type_other", "TEXT");
    add("price_text", "TEXT");
    add("location", "TEXT");
    add("extra_categories", "TEXT");
    add("offline_store", "TEXT");
  }
  // restaurants — category column
  {
    const have = colSet(d, "restaurants");
    if (!have.has("category")) {
      d.exec(`ALTER TABLE restaurants ADD COLUMN category TEXT NOT NULL DEFAULT 'restaurant'`);
    }
  }
  // comments
  {
    const have = colSet(d, "comments");
    const add = (col: string, def: string) => {
      if (!have.has(col)) d.exec(`ALTER TABLE comments ADD COLUMN ${col} ${def}`);
    };
    add("parent_id", "TEXT");
    add("updated_at", "TEXT");
    add("review_id", "TEXT");
    add("images", "TEXT NOT NULL DEFAULT '[]'");
    if (!have.has("review_id")) {
      d.exec(
        "CREATE INDEX IF NOT EXISTS comments_review_idx ON comments(review_id, created_at)"
      );
    }
  }
  // new tables for follows, reactions, blocks
  d.exec(`
    CREATE TABLE IF NOT EXISTS follows (
      follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      followee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (follower_id, followee_id)
    );
    CREATE INDEX IF NOT EXISTS follows_followee_idx ON follows(followee_id);

    CREATE TABLE IF NOT EXISTS reactions (
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (target_type, target_id, user_id, emoji)
    );
    CREATE INDEX IF NOT EXISTS reactions_target_idx ON reactions(target_type, target_id);

    CREATE TABLE IF NOT EXISTS blocks (
      blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS user_aliases (
      alias TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS push_subs_user_idx ON push_subscriptions(user_id);

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, restaurant_id)
    );
    CREATE INDEX IF NOT EXISTS favorites_user_idx ON favorites(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      payload TEXT NOT NULL,
      read_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS notif_user_idx ON notifications(user_id, created_at DESC);

    -- PK：任意两个对手的头对头投票（可以是已测评的店，也可以是随便写的名字）
    CREATE TABLE IF NOT EXISTS pk_battles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      a_name TEXT NOT NULL,
      a_category TEXT NOT NULL DEFAULT 'restaurant',
      a_restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
      b_name TEXT NOT NULL,
      b_category TEXT NOT NULL DEFAULT 'restaurant',
      b_restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS pk_battles_created_idx ON pk_battles(created_at DESC);

    CREATE TABLE IF NOT EXISTS pk_votes (
      battle_id TEXT NOT NULL REFERENCES pk_battles(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      choice TEXT NOT NULL CHECK (choice IN ('a','b')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (battle_id, user_id)
    );

    -- 悬赏：求推荐 + 社交悬赏，可被采纳
    CREATE TABLE IF NOT EXISTS bounties (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT,
      reward TEXT,
      category TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      winner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      fulfilled_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS bounties_status_idx ON bounties(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS bounty_answers (
      id TEXT PRIMARY KEY,
      bounty_id TEXT NOT NULL REFERENCES bounties(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      restaurant_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS bounty_answers_idx ON bounty_answers(bounty_id, created_at);

    -- 意见箱：任何人（包括未登录）都可提交建议，登录用户的昵称自动附上
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      nickname TEXT,
      body TEXT NOT NULL,
      contact TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback(created_at DESC);

    -- 私信：互关用户之间的一对一消息
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      read_at TEXT
    );
    CREATE INDEX IF NOT EXISTS messages_pair_idx ON messages(
      sender_id, receiver_id, created_at DESC
    );
    CREATE INDEX IF NOT EXISTS messages_receiver_idx ON messages(receiver_id, read_at);

    -- 积分流水：每一次加减分都留痕（签到/写测评/被赞/游戏厅输赢/续充）。
    -- ref 是可选去重键：同一篇测评、同一个赞只发一次（INSERT OR IGNORE）；
    -- 游戏类一次性事件 ref 留空（SQLite UNIQUE 允许多个 NULL）。
    CREATE TABLE IF NOT EXISTS points_ledger (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      ref TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS points_ledger_user_idx ON points_ledger(user_id, created_at DESC);
  `);

  // pk_battles v3：从固定 a/b 两选升级为 pk_options 子表（2–8 选项）
  {
    const tables = d
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    const tableNames = new Set(tables.map((t) => t.name));
    const pkCols = tableNames.has("pk_battles")
      ? colSet(d, "pk_battles")
      : new Set<string>();
    if (!tableNames.has("pk_options") && pkCols.has("a_name")) {
      d.pragma("foreign_keys = OFF");
      d.exec(`
        CREATE TABLE pk_options (
          id TEXT PRIMARY KEY,
          battle_id TEXT NOT NULL REFERENCES pk_battles(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'restaurant',
          restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX pk_options_battle_idx ON pk_options(battle_id, sort_order);

        INSERT INTO pk_options (id, battle_id, name, category, restaurant_id, sort_order)
        SELECT id || '_a', id, a_name, a_category, NULLIF(a_restaurant_id,''), 0
        FROM pk_battles WHERE a_name IS NOT NULL AND a_name != '';

        INSERT INTO pk_options (id, battle_id, name, category, restaurant_id, sort_order)
        SELECT id || '_b', id, b_name, b_category, NULLIF(b_restaurant_id,''), 1
        FROM pk_battles WHERE b_name IS NOT NULL AND b_name != '';

        CREATE TABLE pk_votes_v3 (
          battle_id TEXT NOT NULL REFERENCES pk_battles(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          option_id TEXT NOT NULL REFERENCES pk_options(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          PRIMARY KEY (battle_id, user_id)
        );

        INSERT INTO pk_votes_v3 (battle_id, user_id, option_id, created_at)
        SELECT v.battle_id, v.user_id,
               v.battle_id || CASE WHEN v.choice = 'a' THEN '_a' ELSE '_b' END,
               v.created_at
        FROM pk_votes v
        WHERE EXISTS (
          SELECT 1 FROM pk_options o
          WHERE o.id = v.battle_id || CASE WHEN v.choice = 'a' THEN '_a' ELSE '_b' END
        );

        DROP TABLE pk_votes;
        ALTER TABLE pk_votes_v3 RENAME TO pk_votes;

        CREATE TABLE pk_battles_v3 (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO pk_battles_v3 (id, title, creator_id, created_at)
        SELECT id, title, creator_id, created_at FROM pk_battles;
        DROP TABLE pk_battles;
        ALTER TABLE pk_battles_v3 RENAME TO pk_battles;
        CREATE INDEX pk_battles_created_idx ON pk_battles(created_at DESC);
      `);
      d.pragma("foreign_keys = ON");
    }
  }

  // pk_battles：从「只能选已测评的店」升级为「可填任意名字」。
  // 老表把对手存成 restaurant_id（NOT NULL + FK），这里整表重建：
  // 把店名/分类快照进表，restaurant_id 改为可空（只用于卡片跳转）。
  // 注意：若 pk_options 已存在，说明已升级为多选项方案，此旧迁移直接跳过。
  {
    const have = colSet(d, "pk_battles");
    const alreadyOnV3 = !!d
      .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pk_options'")
      .get();
    if (!have.has("a_name") && !alreadyOnV3) {
      d.pragma("foreign_keys = OFF");
      d.exec(`
        CREATE TABLE pk_battles_new (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          a_name TEXT NOT NULL,
          a_category TEXT NOT NULL DEFAULT 'restaurant',
          a_restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
          b_name TEXT NOT NULL,
          b_category TEXT NOT NULL DEFAULT 'restaurant',
          b_restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
          creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO pk_battles_new
          (id, title, a_name, a_category, a_restaurant_id,
           b_name, b_category, b_restaurant_id, creator_id, created_at)
          SELECT o.id, o.title,
                 COALESCE(ra.name, '已删除'), COALESCE(ra.category, 'restaurant'), o.a_restaurant_id,
                 COALESCE(rb.name, '已删除'), COALESCE(rb.category, 'restaurant'), o.b_restaurant_id,
                 o.creator_id, o.created_at
          FROM pk_battles o
          LEFT JOIN restaurants ra ON ra.id = o.a_restaurant_id
          LEFT JOIN restaurants rb ON rb.id = o.b_restaurant_id;
        DROP TABLE pk_battles;
        ALTER TABLE pk_battles_new RENAME TO pk_battles;
        CREATE INDEX IF NOT EXISTS pk_battles_created_idx ON pk_battles(created_at DESC);
      `);
      d.pragma("foreign_keys = ON");
    }
  }
}

export function getDb(): DatabaseType {
  if (_db) return _db;
  const d = new Database(dbPath);
  d.exec(SCHEMA);
  migrate(d);
  installSampleReviews(d);
  _db = d;
  return d;
}

// Install the collection once. Its author uses a disabled PIN record.
function installSampleReviews(db: DatabaseType) {
  const author = "foodie-sample-editor-v1";
  db.transaction(() => {
    if (db.prepare("SELECT 1 FROM users WHERE id = ?").get(author)) return;
    db.prepare("INSERT INTO users (id, nickname, pin_hash) VALUES (?, ?, ?)").run(
      author, "虚构示例编辑部", "disabled"
    );
    const addPlace = db.prepare(`
      INSERT INTO restaurants (id, name, name_norm, category, cover_url) VALUES (?, ?, ?, ?, ?)
    `);
    const addReview = db.prepare(`
      INSERT INTO reviews (id, user_id, restaurant_id, avg_price, rating_price, rating_taste,
        rating_env, rating_service, body, images, tags, dish_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sample of sampleReviews) {
      const placeId = `sample-place-${sample.id}`;
      const name = `${sample.name}（虚构）`;
      const image = `/sample-images/${sample.id}.webp`;
      const [price, taste, environment = 3, service = 3] = sample.scores;
      addPlace.run(placeId, name, name, sample.category, image);
      addReview.run(`sample-review-${sample.id}`, author, placeId, sample.price,
        price, taste, environment, service, `${sample.title}。\n\n${sample.body}`,
        JSON.stringify([image]), JSON.stringify(["虚构示例", "AI 配图", sample.tag]),
        sample.type ? JSON.stringify([sample.type]) : null);
    }
  }).immediate();
}

export function uuid(): string {
  return crypto.randomUUID();
}

export type DbUser = {
  id: string;
  nickname: string;
  pin_hash: string;
  created_at: string;
  birthday: string | null;
  gender: string | null;
  bio: string | null;
  mbti: string | null;
  favorite_food: string | null;
  avoid_food: string | null;
  avatar_emoji: string | null;
  // 平台统一钱包 + 签到（见 migrate()）
  points: number;
  checkin_last_date: string | null;
  checkin_streak: number;
  checkin_total: number;
};

export type DbFeedback = {
  id: string;
  user_id: string | null;
  nickname: string | null;
  body: string;
  contact: string | null;
  created_at: string;
};

export type DbRestaurant = {
  id: string;
  name: string;
  name_norm: string;
  cover_url: string | null;
  category: string;
  created_at: string;
};

export type DbReviewRow = {
  id: string;
  user_id: string;
  restaurant_id: string;
  avg_price: number;
  price_text: string | null;
  rating_price: number;
  rating_taste: number;
  rating_env: number;
  rating_service: number;
  body: string;
  images: string;
  created_at: string;
  tags: string;
  anonymous: number;
  updated_at: string | null;
  dish_type: string | null;
  dish_type_other: string | null;
  location: string | null;
  extra_categories: string | null;
  offline_store: string | null;
};

export function parseTags(s: string | null | undefined): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
}

// dish_type 现在可多选，存 JSON 数组。但历史数据是单个裸字符串（如 "noodles"），
// 所以两种都要兼容：以 [ 开头按 JSON 解析，否则当成单元素数组。
export function parseDishTypes(s: string | null | undefined): string[] {
  if (!s) return [];
  const t = s.trim();
  if (t.startsWith("[")) {
    try {
      const v = JSON.parse(t);
      return Array.isArray(v)
        ? v.filter((x): x is string => typeof x === "string")
        : [];
    } catch {
      return [];
    }
  }
  return [t];
}

export type ReviewJoined = DbReviewRow & {
  nickname: string;
  avatar_emoji: string | null;
  restaurant_name: string;
  restaurant_category: string;
};

export function parseImages(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
}
