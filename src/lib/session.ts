import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session-constants";

// The admin panel never lets client-side JS touch the staff JWT. It's stored
// in an httpOnly cookie set by our own Next.js route handlers (the "BFF"),
// and every backend call is proxied server-side by /api/proxy/[...path],
// which attaches it as a Bearer header. This closes off the XSS-driven
// token theft that plain localStorage/JS-readable-cookie storage allows —
// a malicious script running in the page simply has no way to read it.

export { SESSION_COOKIE };

export interface SessionCookieOptions {
  maxAgeSeconds: number;
}

// Best-effort decode of the JWT's `exp` claim (no signature check needed —
// we only use this to size the cookie's maxAge to match the token's actual
// lifetime; the backend independently verifies the signature on every
// proxied request regardless of what the cookie says).
export function decodeJwtExpirySeconds(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const decoded = JSON.parse(json);
    if (typeof decoded.exp !== "number") return null;
    const secondsLeft = decoded.exp - Math.floor(Date.now() / 1000);
    return secondsLeft > 0 ? secondsLeft : null;
  } catch {
    return null;
  }
}

export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

// Cookie flags: httpOnly (no JS access at all, on top of never being sent
// to the client in the first place), sameSite=lax (sent on top-level
// navigation/same-site fetches, blocks cross-site POST/CSRF-style abuse),
// secure in production (never sent over plain HTTP once deployed).
export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds
  };
}
