import webpush from "web-push";
import { getDb } from "./db";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:admin@example.com";

let configured = false;
function ensureConfigured(): boolean {
  if (configured) return true;
  if (!PUBLIC_KEY || !PRIVATE_KEY) return false;
  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
  configured = true;
  return true;
}

export type PushSub = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export function saveSubscription(userId: string, sub: PushSub): void {
  getDb()
    .prepare(
      `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         user_id = excluded.user_id,
         p256dh = excluded.p256dh,
         auth = excluded.auth`
    )
    .run(sub.endpoint, userId, sub.keys.p256dh, sub.keys.auth);
}

export function removeSubscription(endpoint: string): void {
  getDb().prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}

type SubRow = { endpoint: string; p256dh: string; auth: string };

export type PushPayload = { title: string; body: string; url?: string };

// Best-effort: send a push to every device a user has registered. Never throws.
export async function sendPushToUser(
  userId: string,
  payload: PushPayload
): Promise<void> {
  if (!ensureConfigured()) return;
  const rows = getDb()
    .prepare(
      "SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?"
    )
    .all(userId) as SubRow[];
  if (rows.length === 0) return;

  const body = JSON.stringify(payload);
  await Promise.all(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          body
        );
      } catch (err: unknown) {
        // 404/410 mean the subscription is dead — prune it.
        const code = (err as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) removeSubscription(row.endpoint);
      }
    })
  );
}
