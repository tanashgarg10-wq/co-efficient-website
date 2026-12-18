import { env } from "cloudflare:workers";
import { hashValue, type VisitorSession } from "../visitor-session";
import { RequestError } from "./validation";

const WINDOW_MS = 5 * 60 * 1000;

async function increment(key: string, now: number): Promise<number> {
  if (!env.DB) throw new Error("Storage unavailable");
  const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const row = await env.DB.prepare(
    "INSERT INTO request_limits (key, window_start, count) VALUES (?, ?, 1) " +
    "ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, " +
    "count = CASE WHEN request_limits.window_start = excluded.window_start THEN request_limits.count + 1 ELSE 1 END " +
    "RETURNING count"
  ).bind(key, windowStart).first<{ count: number }>();
  if (!row) throw new Error("Counter unavailable");
  return row.count;
}

export async function enforceWriteLimit(request: Request, session: VisitorSession): Promise<void> {
  const now = Date.now();
  if (await increment(session.userId, now) > 30) {
    throw new RequestError("You have submitted several updates. Please wait a few minutes and try again.", 429);
  }
  // Cloudflare supplies this header at the edge; no address is stored in plaintext.
  const address = request.headers.get("cf-connecting-ip");
  if (address && await increment(`ip_${await hashValue(address)}`, now) > 200) {
    throw new RequestError("Please wait a few minutes before submitting again.", 429);
  }
}
