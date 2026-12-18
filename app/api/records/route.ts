import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { communityRecords } from "../../../db/schema";
import { getVisitorSession, withVisitorCookie, type VisitorSession } from "../../visitor-session";
import { syncSubmissionToSheet } from "../../lib/sheets-sync";
import { json, readJson, recordSchema, requestFailure } from "../validation";
import { enforceWriteLimit } from "../write-limits";
import { persistAndSyncSubmission, type RecordRepository } from "./service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let session: VisitorSession | undefined;
  try {
    const submission = recordSchema.parse(await readJson(request, 20_000));
    session = await getVisitorSession(request);
    await enforceWriteLimit(request, session);
    const db = getDb();
    const repository: RecordRepository = {
      async find(id) {
        const rows = await db.select().from(communityRecords).where(eq(communityRecords.id, id)).limit(1);
        return rows[0] || null;
      },
      async insert(record) {
        const inserted = await db.insert(communityRecords).values(record).onConflictDoNothing().returning({ id: communityRecords.id });
        return inserted.length > 0;
      },
      async markSynced(id, userId, timestamp) {
        await db.update(communityRecords).set({ syncedAt: timestamp })
          .where(and(eq(communityRecords.id, id), eq(communityRecords.userId, userId)));
      },
    };
    const result = await persistAndSyncSubmission(submission, session.userId, repository, syncSubmissionToSheet);
    return withVisitorCookie(json({ ok: true, saved: true, id: result.id, next: "/welcome" }, result.created ? 201 : 200), session);
  } catch (error) {
    const response = requestFailure(error);
    return session ? withVisitorCookie(response, session) : response;
  }
}
