export type Member = { id: string; username: string; displayName: string; email?: string | null };
export type MemberGroup = {
  id: string; title: string; topic: string; goal: string; level: string;
  availability: string; capacity: number; memberCount: number; weeklyHours: number; description?: string;
  ownerId?: string; ownerName?: string; isMember: boolean; isOwner: boolean;
  createdAt?: number;
};

export class MemberRequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function memberRequest<T>(path: string, method = "GET", body?: unknown, memberId?: string): Promise<T> {
  const response = await fetch(path, {
    method, credentials: "same-origin", cache: "no-store",
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(memberId ? { "X-Co-efficient-Member": memberId } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => ({})) as { error?: string; code?: string };
  if (response.status === 409 && payload.code === "ACCOUNT_CHANGED") {
    window.location.reload();
    throw new MemberRequestError("Your account changed. Reloading…", response.status);
  }
  if (!response.ok) throw new MemberRequestError(payload.error || "We couldn’t complete that request. Please try again.", response.status);
  return payload as T;
}

export function dashboardDestination() {
  if (typeof window === "undefined") return "/dashboard";
  const next = new URLSearchParams(window.location.search).get("next");
  return next && /^\/dashboard(?:\/|\?|$)/.test(next) ? next : "/dashboard";
}

export function signInForCurrentPage() {
  const next = window.location.pathname + window.location.search;
  window.location.replace(`/login?next=${encodeURIComponent(next)}`);
}
