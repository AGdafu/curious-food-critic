import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import crypto from "node:crypto";

export type SessionData = {
  userId?: string;
  nickname?: string;
};

const password =
  process.env.SESSION_PASSWORD ??
  "";

if (password.length < 32) {
  throw new Error("SESSION_PASSWORD must be at least 32 chars");
}

// secure is intentionally false: we are behind a reverse-proxy tunnel
// (localhost.run / cloudflared / etc.) that terminates TLS at the edge and
// forwards plain HTTP to this backend. With secure:true, Next.js would refuse
// to set the cookie because it sees the request as HTTP, breaking sessions
// even though the browser-side connection is HTTPS.
export const sessionOptions: SessionOptions = {
  password,
  cookieName: "cf_session",
  cookieOptions: {
    secure: false,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export function hashPin(pin: string, salt: string): string {
  return crypto
    .createHash("sha256")
    .update(`${salt}::${pin}`)
    .digest("hex");
}

export function makePinRecord(pin: string): string {
  const salt = crypto.randomBytes(8).toString("hex");
  return `${salt}$${hashPin(pin, salt)}`;
}

export function verifyPin(pin: string, record: string): boolean {
  const [salt, expected] = record.split("$");
  if (!salt || !expected) return false;
  const actual = hashPin(pin, salt);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}
