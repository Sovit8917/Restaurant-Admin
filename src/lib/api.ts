// Thin fetch wrapper for the restaurant-backend API.
//
// The staff JWT is never held in browser JS (no localStorage, no JS-readable
// cookie) — it lives only in an httpOnly cookie set by /api/auth/login.
// Every call here goes to our own Next.js server (`/api/proxy/...`), which
// reads that cookie and attaches it as a Bearer header before forwarding to
// the real backend. This means an XSS bug in the admin panel can no longer
// walk off with a staff session token the way reading localStorage would
// have allowed. See src/app/api/proxy/[...path]/route.ts.

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export class ApiRequestError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
  body?: unknown;
  isForm?: boolean;
  skipAuth?: boolean;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, isForm = false } = opts;

  const headers: Record<string, string> = {};
  if (!isForm) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api/proxy${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    // Same-origin request to our own Next server — the httpOnly session
    // cookie rides along automatically; this just makes that explicit.
    credentials: "same-origin",
    cache: "no-store"
  });

  if (res.status === 204) return undefined as T;

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : await res.text();

  if (!res.ok) {
    const message = (isJson && (data as { message?: string })?.message) || res.statusText || "Request failed";
    if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new ApiRequestError(message, res.status, isJson ? (data as { details?: unknown }).details : undefined);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown, opts: Partial<RequestOptions> = {}) =>
    request<T>(path, { method: "POST", body, ...opts }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  // Public static asset (uploaded menu images) — served unauthenticated
  // straight off the backend, so this can bypass the proxy.
  uploadUrl: (path: string) => `${API_URL}${path}`,
  // Fetches a binary/text file (PDF, CSV, …) through the proxy (so the auth
  // cookie is applied) and triggers a browser download.
  async downloadFile(path: string, fallbackFilename: string): Promise<void> {
    const res = await fetch(`/api/proxy${path}`, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) {
      let message = res.statusText || "Download failed";
      try {
        const data = await res.json();
        message = data?.message || message;
      } catch {
        // response wasn't JSON — keep the default message
      }
      throw new ApiRequestError(message, res.status);
    }
    const disposition = res.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match?.[1] || fallbackFilename;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
};

export { API_URL };
