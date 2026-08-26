import { NextResponse } from "next/server";
import { getSessionToken, SESSION_COOKIE } from "@/lib/session";

const API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const upstream = await fetch(`${API_URL}/api/auth/staff/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store"
  });

  if (!upstream.ok) {
    // Token expired/revoked server-side (password change, deactivation,
    // token version bump) — drop the now-useless cookie along with the 401
    // so the client doesn't keep retrying against a dead session.
    const response = NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }

  const user = await upstream.json();
  return NextResponse.json(user);
}
