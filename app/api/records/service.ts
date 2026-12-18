import type { z } from "zod";
import { RequestError, type recordSchema } from "../validation";

export type Submission = z.infer<typeof recordSchema>;
export type StoredRecord = {
  id: string; userId: string; kind: string; data: string;
  createdAt: number; syncedAt: number | null;
};
export type SheetSubmission = { id: string; kind: string; data: Record<string, unknown>; createdAt: number };
export interface RecordRepository {
  find(id: string): Promise<StoredRecord | null>;
  insert(record: StoredRecord): Promise<boolean>;
  markSynced(id: string, userId: string, timestamp: number): Promise<void>;
}

export async function persistAndSyncSubmission(
  submission: Submission,
  userId: string,
  repository: RecordRepository,
  sync: (record: SheetSubmission) => Promise<void>,
) {
  const data = JSON.stringify(submission.data);
  let stored = await repository.find(submission.requestId);
  let created = false;
  if (!stored) {
    const candidate: StoredRecord = {
      id: submission.requestId, userId, kind: submission.kind,
      data, createdAt: Date.now(), syncedAt: null,
    };
    created = await repository.insert(candidate);
    stored = created ? candidate : await repository.find(candidate.id);
  }
  if (!stored || stored.userId !== userId || stored.kind !== submission.kind || stored.data !== data) {
    throw new RequestError("This submission could not be reused. Please refresh the page and submit again.", 409);
  }
  if (stored.syncedAt === null) {
    // The destination must also deduplicate by id: a successful append may be
    // followed by an interrupted response before the local success marker saves.
    await sync({ id: stored.id, kind: stored.kind, data: JSON.parse(stored.data), createdAt: stored.createdAt });
    await repository.markSynced(stored.id, userId, Date.now());
  }
  return { id: stored.id, created };
}
