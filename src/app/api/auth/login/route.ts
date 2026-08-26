import { NextRequest, NextResponse } from "next/server";
import { decodeJwtExpirySeconds, sessionCookieOptions, SESSION_COOKIE } from "@/lib/session";

const API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const DEFAULT_MAX_AGE = 12 * 60 * 60; // matches the backend's default JWT_EXPIRES_IN of 12h

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "BadRequest", message: "Invalid request body" }, { status: 400 });
  }

  const upstream = await fetch(`${API_URL}/api/auth/staff/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: body.email, password: body.password })
  });

  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(
      { error: data?.error || "Unauthorized", message: data?.message || "Invalid credentials" },
      { status: upstream.status }
    );
  }

  const { token, user } = data as { token: string; user: { role: string } };

  // Same access restriction the admin panel has always enforced: only
  // admin/manager accounts get in here, kitchen/waiter staff use the
  // mobile app instead. Checked here, server-side, before a cookie is
  // ever issued for this login.
  if (!token || !["admin", "manager"].includes(user?.role)) {
    return NextResponse.json(
      { error: "Forbidden", message: "This account does not have admin panel access. Only admin/manager roles may sign in here." },
      { status: 403 }
    );
  }

  const maxAge = decodeJwtExpirySeconds(token) ?? DEFAULT_MAX_AGE;

  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge));
  return response;
}
