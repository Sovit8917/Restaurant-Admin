import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-constants";

// This only checks whether the cookie exists — it does not (and cannot,
// cheaply, at the edge) verify the JWT signature or role. That verification
// still happens on every real request: /api/auth/me and every /api/proxy
// call re-check the token against the backend. This middleware is purely a
// UX shortcut so a signed-out visitor bounces to /login before the
// protected layout even renders, instead of after a flash of its shell.
export function middleware(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const { pathname } = request.nextUrl;

  if (!hasSession && pathname !== "/login") {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/orders/:path*", "/menu/:path*", "/tables/:path*", "/staff/:path*", "/customers/:path*", "/reports/:path*", "/settings/:path*", "/feedback/:path*"]
};
