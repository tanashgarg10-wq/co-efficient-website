const COOKIE_NAME = "coefficient_visitor";
const YEAR_SECONDS = 60 * 60 * 24 * 365;

export type VisitorSession = { userId: string; cookie: string | null };

export async function hashValue(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

// This opaque cookie is a browser recovery key, not a claimed person/account ID.
// Its SHA-256 digest is the only identifier persisted alongside private data.
export async function getVisitorSession(request: Request): Promise<VisitorSession> {
  const stored = request.headers.get("cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  const existing = stored && /^[0-9a-f]{64}$/.test(stored) ? stored : null;
  const token = existing || Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return {
    userId: `guest_${await hashValue(token)}`,
    cookie: existing ? null : `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${YEAR_SECONDS}${secure}`,
  };
}

export function withVisitorCookie(response: Response, session: VisitorSession): Response {
  if (session.cookie) response.headers.append("Set-Cookie", session.cookie);
  return response;
}
