import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { RequestError } from "../app/api/validation.ts";

// Load the production service with Node while preserving its real validation
// dependency (the app bundler normally resolves extensionless TS imports).
const serviceUrl = new URL("../app/api/records/service.ts", import.meta.url);
const source = await readFile(serviceUrl, "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace('"../validation"', JSON.stringify(new URL("../app/api/validation.ts", import.meta.url).href));
const { persistAndSyncSubmission } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

function repository() {
  const rows = new Map();
  return {
    rows,
    async find(id) { return rows.get(id) || null; },
    async insert(row) { if (rows.has(row.id)) return false; rows.set(row.id, { ...row }); return true; },
    async markSynced(id, userId, timestamp) { const row = rows.get(id); assert.equal(row.userId, userId); row.syncedAt = timestamp; },
  };
}
const submission = () => ({ requestId: crypto.randomUUID(), kind: "contact", data: { name: "Test learner", email: "test@example.invalid", reason: "Question", message: "A local test enquiry" } });

test("first anonymous submission persists before sync and succeeds only after confirmation", async () => {
  const repo = repository();
  const input = submission();
  const result = await persistAndSyncSubmission(input, "guest_one", repo, async record => {
    assert.equal(repo.rows.size, 1);
    assert.equal(repo.rows.get(record.id).syncedAt, null);
    assert.deepEqual(record.data, input.data);
    assert.ok(!("userId" in record));
  });
  assert.equal(result.created, true);
  assert.equal(result.id, input.requestId);
  assert.ok(repo.rows.get(result.id).syncedAt > 0);
});

test("external failure leaves a pending durable record; retry reuses its ID, then replay skips sync", async () => {
  const repo = repository();
  const input = submission();
  await assert.rejects(persistAndSyncSubmission(input, "guest_one", repo, async () => { throw new Error("Destination unavailable"); }));
  assert.equal(repo.rows.size, 1);
  assert.equal(repo.rows.get(input.requestId).syncedAt, null);
  let calls = 0;
  const result = await persistAndSyncSubmission(input, "guest_one", repo, async () => { calls++; });
  assert.equal(result.created, false);
  await persistAndSyncSubmission(input, "guest_one", repo, async () => { calls++; });
  assert.equal(calls, 1);
  assert.equal(repo.rows.size, 1);
});

test("guessing another browser's request ID or reusing it for changed data cannot alter or sync a record", async () => {
  const repo = repository();
  const input = submission();
  await persistAndSyncSubmission(input, "guest_one", repo, async () => {});
  const original = structuredClone(repo.rows.get(input.requestId));
  let calls = 0;
  await assert.rejects(persistAndSyncSubmission(input, "guest_two", repo, async () => { calls++; }), error => error instanceof RequestError && error.status === 409);
  await assert.rejects(persistAndSyncSubmission({ ...input, data: { ...input.data, name: "Changed" } }, "guest_one", repo, async () => { calls++; }), error => error instanceof RequestError && error.status === 409);
  assert.equal(calls, 0);
  assert.deepEqual(repo.rows.get(input.requestId), original);
});
