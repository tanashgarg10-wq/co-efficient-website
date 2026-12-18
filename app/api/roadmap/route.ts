import { eq } from "drizzle-orm";
import { memberRequestFailure, requireMember } from "../../lib/member-auth";
import { getDb } from "../../../db";
import { savedRoadmaps } from "../../../db/schema";
import { json, readJson, roadmapSchema } from "../validation";
import { enforceWriteLimit } from "../write-limits";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const rows = await getDb().select({ plan: savedRoadmaps.plan }).from(savedRoadmaps)
      .where(eq(savedRoadmaps.userId, member.id)).limit(1);
    return json({ plan: rows[0] ? JSON.parse(rows[0].plan) : null });
  } catch (error) { return memberRequestFailure(error); }
}

export async function PUT(request: Request) {
  try {
    const plan = roadmapSchema.parse(await readJson(request, 120_000));
    const member = await requireMember(request, true);
    await enforceWriteLimit(request, { userId: member.id, cookie: null });
    const row = { userId: member.id, plan: JSON.stringify(plan), updatedAt: Date.now() };
    await getDb().insert(savedRoadmaps).values(row).onConflictDoUpdate({
      target: savedRoadmaps.userId,
      set: { plan: row.plan, updatedAt: row.updatedAt },
    });
    return json({ ok: true, saved: true });
  } catch (error) { return memberRequestFailure(error); }
}
