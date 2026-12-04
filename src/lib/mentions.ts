import { getDb } from "./db";

const PATTERN = /@([A-Za-z0-9_一-龥]{1,20})/g;

export function extractMentions(text: string): string[] {
  if (!text) return [];
  const names = new Set<string>();
  PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PATTERN.exec(text)) !== null) names.add(m[1]);
  return [...names];
}

/**
 * Given a list of nickname tokens that appear in @mentions, return a map
 * from each token to the user's CURRENT nickname. Resolves direct matches
 * first, then falls back to user_aliases. Names that don't resolve to any
 * user are omitted from the map (caller falls back to literal text).
 */
export function resolveMentionMap(names: string[]): Record<string, string> {
  if (names.length === 0) return {};
  const db = getDb();
  const out: Record<string, string> = {};

  const ph = names.map(() => "?").join(",");
  const direct = db
    .prepare(`SELECT nickname FROM users WHERE nickname IN (${ph})`)
    .all(...names) as { nickname: string }[];
  const directSet = new Set(direct.map((d) => d.nickname));
  for (const n of directSet) out[n] = n;

  const remaining = names.filter((n) => !directSet.has(n));
  if (remaining.length > 0) {
    const ph2 = remaining.map(() => "?").join(",");
    const rows = db
      .prepare(
        `SELECT a.alias AS alias, u.nickname AS current
         FROM user_aliases a JOIN users u ON u.id = a.user_id
         WHERE a.alias IN (${ph2})`
      )
      .all(...remaining) as { alias: string; current: string }[];
    for (const r of rows) out[r.alias] = r.current;
  }
  return out;
}

/** Batch helper: collect all mentions across many texts, resolve once. */
export function resolveMentionsAcross(texts: string[]): Record<string, string> {
  const all = new Set<string>();
  for (const t of texts) for (const n of extractMentions(t)) all.add(n);
  return resolveMentionMap([...all]);
}
