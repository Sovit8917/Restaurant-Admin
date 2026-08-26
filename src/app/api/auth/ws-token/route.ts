import { NextResponse } from "next/server";
import { getSessionToken } from "@/lib/session";

// The one deliberate exception to "the client never sees the token": native
// WebSocket clients can't attach an Authorization header to the upgrade
// request, so the backend's realtime routes authenticate via a `?token=`
// query param instead. We hand it out here, minted fresh from the httpOnly
// cookie on demand, rather than ever persisting it in localStorage/JS state —
// it lives only as long as the socket needs it to connect.
export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ token });
}
