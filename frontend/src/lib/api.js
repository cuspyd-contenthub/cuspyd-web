import { useMutation } from "@tanstack/react-query";

// Empty means "same origin": the Vite dev proxy (or your reverse proxy in
// production) forwards /api to the backend, and the session cookie just works.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

/**
 * Error thrown for any non-2xx response. `body` is the parsed JSON error:
 *   { error: "message", code?: "locked" | "daily_limit" | "otp_invalid" | ..., fields?: {name: ["msg"]}, ... }
 */
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.body = body ?? {};
    this.code = body?.code;
  }

  /** First message for a form field, if the server rejected it. */
  field(name) {
    return this.body.fields?.[name]?.[0];
  }
}

export const UNAUTHORIZED_EVENT = "cuspyd:unauthorized";

async function request(method, path, body, { raw = false } = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => null);
    // Session gone (logged out elsewhere, expired, suspended): let the app sign out.
    if (res.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(res.status, errorBody);
  }
  if (raw) return res;
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body ?? {}),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  del: (path) => request("DELETE", path),
  upload: (path, file, field = "file") => {
    const form = new FormData();
    form.append(field, file);
    return request("POST", path, form);
  },
  raw: (path) => request("GET", path, undefined, { raw: true }),
};

/** Human message for any thrown error. */
export function errorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "Can't reach the server. Check your connection and try again.";
  return fallback;
}

/** Build a query string, dropping empty values. */
export function qs(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}

/**
 * Saves a lead (hands-on interest or newsletter subscription). Resolves with the stored lead.
 * @param {{name: string, email: string, phone: string|null, interest: string, plan: string|null}} lead
 */
export function useCreateLead() {
  return useMutation({ mutationFn: (lead) => api.post("/leads", lead) });
}
