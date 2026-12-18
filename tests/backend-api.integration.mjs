import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

// Run only on a local preview with REGISTRATION_SHEETS_TEST_MODE set to the
// same success/failure mode below. Never run this suite on a hosted Site.
const base = new URL(process.argv[2] || "http://127.0.0.1:5173");
const mode = process.argv[3];
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname), "Use a local preview only.");
assert.ok(["success", "failure"].includes(mode), "Specify success or failure to match the preview's mock Sheets mode.");
const label = `Local QA ${crypto.randomUUID()}`;
const ids = [];
const owners = new Set();

function sql(query) {
  const result = spawnSync(process.execPath, ["--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", "--local", "--config", "dist/server/wrangler.json", "--persist-to", ".wrangler/state", "--command", query, "--json"], { encoding: "utf8", timeout: 60_000 });
  if (result.status !== 0) throw new Error(`Local verification failed: ${result.stderr || result.stdout}`);
  return JSON.parse(result.stdout)[0].results;
}

function client() {
  let cookie = "";
  return {
    async call(path, { method = "GET", body, origin = base.origin } = {}) {
      const response = await fetch(new URL(path, base), {
        method, signal: AbortSignal.timeout(30_000), headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body !== undefined ? { "Content-Type": "application/json", Origin: origin } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const next = response.headers.getSetCookie().find(value => value.startsWith("coefficient_visitor="));
      if (next) cookie = next.split(";")[0];
      return response;
    },
    get cookie() { return cookie; },
  };
}

const first = client();
const second = client();
const submit = (kind, data) => ({ requestId: crypto.randomUUID(), website: "", kind, data });
const records = [
  submit("join", { name: label, email: "local-test@example.invalid", phone: "+91 90000 00001", city: "Local test city", occupation: "Student", interests: ["Coding"], goal: "Build a local QA webpage", level: "Beginner", availability: "Weekends", consent: true }),
  submit("proposal", { name: label, email: "local-test@example.invalid", phone: "+91 90000 00001", interest: "Creative writing", goal: "Practice a local test exercise", level: "All levels", availability: "Saturdays", size: 4 }),
  submit("contact", { name: label, email: "local-test@example.invalid", reason: "Something else", message: "This is a local synthetic test only." }),
  submit("checkin", { completed: label, difficult: "A synthetic exercise", help: "A local example", next: "Finish the test" }),
];

try {
  const initial = await first.call("/api/roadmap");
  assert.equal(initial.status, 401);
  assert.equal((await second.call("/api/roadmap")).status, 401);
  const unregistered = await first.call("/api/registration-status");
  assert.deepEqual(await unregistered.json(), { registered: false, kind: null });

  assert.equal((await first.call("/api/records", { method: "POST", body: { ...records[0], data: { ...records[0].data, consent: false } } })).status, 400);
  assert.equal((await first.call("/api/records", { method: "POST", body: { ...records[0], website: "https://spam.invalid" } })).status, 400);
  assert.equal((await first.call("/api/records", { method: "POST", body: records[0], origin: "https://unrelated.invalid" })).status, 403);
  assert.equal(sql(`SELECT COUNT(*) AS total FROM community_records WHERE instr(data, '${label}') > 0;`)[0].total, 0);

  for (const record of records) {
    ids.push(record.requestId);
    const response = await first.call("/api/records", { method: "POST", body: record });
    const payload = await response.json();
    assert.equal(response.status, mode === "success" ? 201 : 503, JSON.stringify(payload));
    const stored = sql(`SELECT user_id, synced_at FROM community_records WHERE id = '${record.requestId}';`);
    assert.equal(stored.length, 1);
    owners.add(stored[0].user_id);
    assert.match(stored[0].user_id, /^guest_[a-f0-9]{64}$/);
    if (mode === "success") {
      assert.deepEqual(payload, { ok: true, saved: true, id: record.requestId, next: "/welcome" });
      assert.ok(stored[0].synced_at > 0);
    } else {
      assert.equal(payload.saved, undefined);
      assert.equal(stored[0].synced_at, null);
      assert.ok(!JSON.stringify(payload).includes("http"));
    }
    const retry = await first.call("/api/records", { method: "POST", body: record });
    assert.equal(retry.status, mode === "success" ? 200 : 503);
  }
  assert.equal(sql(`SELECT COUNT(*) AS total FROM community_records WHERE instr(data, '${label}') > 0;`)[0].total, records.length);
  assert.equal((await second.call("/api/records", { method: "POST", body: records[0] })).status, 409);
  assert.equal((await first.call("/api/records", { method: "POST", body: { ...records[0], data: { ...records[0].data, city: "Different" } } })).status, 409);
  assert.deepEqual(await (await second.call("/api/registration-status")).json(), { registered: false, kind: null });
  assert.deepEqual(await (await first.call("/api/registration-status")).json(), mode === "success" ? { registered: true, kind: "checkin" } : { registered: false, kind: null });
  console.log(`PASS ${mode}: anonymous form saves, destination acknowledgement, retries, validation, and registration isolation.`);

  const week = { title: "Practice", milestone: "First draft", tasks: ["Try an exercise"], discussion: "What did you learn?", checkpoint: "Review progress" };
  const plan = { inputs: { goal: label, level: "Beginner", duration: 2, hours: 2, mode: "group" }, weeks: [week, week], checked: ["0-0"] };
  assert.equal((await first.call("/api/roadmap", { method: "PUT", body: plan })).status, 401);
  console.log("PASS: anonymous community registration does not grant member roadmap access.");
} finally {
  for (const visitor of [first, second]) {
    const token = visitor.cookie.split("=")[1];
    if (token) owners.add(`guest_${createHash("sha256").update(token).digest("hex")}`);
  }
  for (const row of sql(`SELECT DISTINCT user_id FROM community_records WHERE instr(data, '${label}') > 0;`)) owners.add(row.user_id);
  sql(`DELETE FROM community_records WHERE instr(data, '${label}') > 0;`);
  sql(`DELETE FROM saved_roadmaps WHERE instr(plan, '${label}') > 0;`);
  for (const owner of owners) {
    assert.match(owner, /^guest_[a-f0-9]{64}$/);
    sql(`DELETE FROM request_limits WHERE key = '${owner}';`);
  }
  assert.equal(sql(`SELECT COUNT(*) AS total FROM community_records WHERE instr(data, '${label}') > 0;`)[0].total, 0);
  console.log("PASS: synthetic local records and roadmap removed.");
}
