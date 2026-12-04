import { parseDbTime } from "./time";

// A user counts as "online" if they pinged within the last 2 minutes.
// (The Pinger heartbeat fires every 60s, so 2 min tolerates one missed beat.)
export function isOnline(lastSeen: string | null | undefined): boolean {
  if (!lastSeen) return false;
  return Date.now() - parseDbTime(lastSeen).getTime() < 2 * 60 * 1000;
}
