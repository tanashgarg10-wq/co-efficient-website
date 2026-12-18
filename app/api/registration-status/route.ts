import { env } from "cloudflare:workers";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "../../../db";
import { communityRecords } from "../../../db/schema";
import { getVisitorSession, withVisitorCookie, type VisitorSession } from "../../visitor-session";
import { json } from "../validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let session: VisitorSession | undefined;
  try {
    session = await getVisitorSession(request);
    const rows = await getDb().select({ kind: communityRecords.kind }).from(communityRecords)
      .where(and(eq(communityRecords.userId, session.userId), isNotNull(communityRecords.syncedAt)))
      .orderBy(desc(communityRecords.createdAt)).limit(1);
    const registered = rows.length > 0;
    const invite = (env as { COMMUNITY_INVITE_URL?: string }).COMMUNITY_INVITE_URL?.trim();
    const whatsappInvite = registered && invite && /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]+$/.test(invite)
      ? invite : null;
    return withVisitorCookie(json({ registered, kind: rows[0]?.kind ?? null, ...(whatsappInvite ? { whatsappInvite } : {}) }), session);
  } catch {
    const response = json({ error: "We could not check your registration. Please try again." }, 503);
    return session ? withVisitorCookie(response, session) : response;
  }
}
