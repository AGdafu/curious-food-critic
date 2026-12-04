import fs from "node:fs";
import path from "node:path";

const logDir = path.join(process.cwd(), "data");
const logFile = path.join(logDir, "error.log");

let ensured = false;
function ensure() {
  if (ensured) return;
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
  ensured = true;
}

/**
 * Append a structured error line to data/error.log. Best-effort: never throws,
 * never blocks the caller. Use inside API-route catch blocks so failures show
 * up somewhere useful instead of disappearing into the void.
 */
export function logError(where: string, err: unknown, extra?: Record<string, unknown>) {
  try {
    ensure();
    const ts = new Date().toISOString();
    const message =
      err instanceof Error ? err.message : typeof err === "string" ? err : JSON.stringify(err);
    const stack = err instanceof Error && err.stack ? err.stack : null;
    const line = JSON.stringify({ ts, where, message, stack, extra }) + "\n";
    fs.appendFileSync(logFile, line, { encoding: "utf8" });
  } catch {
    // swallow — logging must never crash a request
  }
}

export function logInfo(where: string, msg: string, extra?: Record<string, unknown>) {
  try {
    ensure();
    const ts = new Date().toISOString();
    const line = JSON.stringify({ ts, level: "info", where, message: msg, extra }) + "\n";
    fs.appendFileSync(logFile, line, { encoding: "utf8" });
  } catch {
    // ignore
  }
}
