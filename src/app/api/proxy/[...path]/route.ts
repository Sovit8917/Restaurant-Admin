import { NextRequest, NextResponse } from "next/server";
import { getSessionToken, SESSION_COOKIE } from "@/lib/session";

const API_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// Headers we must not blindly forward in either direction (hop-by-hop /
// framing headers that fetch or Next's runtime need to control themselves).
const STRIP_REQUEST_HEADERS = new Set(["host", "content-length", "connection", "cookie"]);
const STRIP_RESPONSE_HEADERS = new Set(["content-encoding", "content-length", "connection", "transfer-encoding"]);

async function proxy(request: NextRequest, path: string[]) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized", message: "Not signed in" }, { status: 401 });
  }

  const search = request.nextUrl.search || "";
  const targetUrl = `${API_URL}/${path.join("/")}${search}`;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) headers.set(key, value);
  });
  headers.set("Authorization", `Bearer ${token}`);

  const hasBody = !["GET", "HEAD"].includes(request.method);

  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers,
    // Stream the body through as-is (covers both JSON and multipart/form-data
    // uploads, e.g. the menu-item image upload, without buffering it here).
    body: hasBody ? request.body : undefined,
    duplex: hasBody ? "half" : undefined,
    cache: "no-store",
    redirect: "manual"
  } as RequestInit & { duplex?: "half" });

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!STRIP_RESPONSE_HEADERS.has(key.toLowerCase())) responseHeaders.set(key, value);
  });

  if (upstream.status === 401) {
    // The backend rejected the token itself (expired/revoked) — clear the
    // now-dead cookie so the client's next /api/auth/me check reflects it.
    const body = await upstream.arrayBuffer();
    const response = new NextResponse(body, { status: 401, headers: responseHeaders });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }

  const body = await upstream.arrayBuffer();
  return new NextResponse(body, { status: upstream.status, headers: responseHeaders });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await params).path);
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await params).path);
}
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await params).path);
}
export async function PUT(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await params).path);
}
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, (await params).path);
}
