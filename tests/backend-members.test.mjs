import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const modules = new Map();
const envModule = `data:text/javascript,${encodeURIComponent("export const env = { get DB() { return globalThis.__memberTestDb; } };")}`;

// Execute real route handlers and production SQL. Only the Workers environment
// binding is replaced; this catches auth/serialization regressions below HTTP.
async function load(relativePath) {
  const absolute = resolve(root, relativePath);
  if (modules.has(absolute)) return modules.get(absolute);
  let source = ts.transpileModule(await readFile(absolute, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const imports = [...source.matchAll(/(?:from\s+|import\s*)["']([^"']+)["']/g)].map(match => match[1]);
  for (const specifier of new Set(imports)) {
    let target;
    if (specifier === "cloudflare:workers") target = envModule;
    else if (specifier.startsWith(".")) {
      const candidate = resolve(dirname(absolute), specifier);
      let file;
      try { await readFile(`${candidate}.ts`); file = `${candidate}.ts`; }
      catch { file = resolve(candidate, "index.ts"); }
      target = await moduleUrl(file);
    } else if (!specifier.startsWith("node:")) target = pathToFileURL(require.resolve(specifier)).href;
    if (target) source = source.replaceAll(`"${specifier}"`, JSON.stringify(target)).replaceAll(`'${specifier}'`, JSON.stringify(target));
  }
  const url = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  modules.set(absolute, url);
  return url;
}
async function moduleUrl(path) { return load(path); }
async function module(path) { return import(await load(path)); }

function d1(sqlite) {
  function prepare(sql) {
    let values = [];
    const statement = {
      bind(...args) { values = args; return statement; },
      async first(column) { const row = sqlite.prepare(sql).get(...values) || null; return column && row ? row[column] : row; },
      async all() { return { results: sqlite.prepare(sql).all(...values), success: true, meta: {} }; },
      async raw() { return sqlite.prepare(sql).all(...values).map(row => Object.values(row)); },
      async run() { const result = sqlite.prepare(sql).run(...values); return { success: true, results: [], meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } }; },
    };
    return statement;
  }
  return {
    prepare,
    async batch(statements) {
      sqlite.exec("BEGIN IMMEDIATE");
      try { const results = []; for (const statement of statements) results.push(await statement.run()); sqlite.exec("COMMIT"); return results; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
  };
}

async function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  for (const name of (await readdir(resolve(root, "drizzle"))).filter(name => name.endsWith(".sql")).sort()) sqlite.exec(await readFile(resolve(root, "drizzle", name), "utf8"));
  globalThis.__memberTestDb = d1(sqlite);
  return sqlite;
}

const origin = "https://co-efficient.site";
const password = "local testing password 123";
function request(path, { method = "GET", data, cookie, headers = {} } = {}) {
  return new Request(`${origin}${path}`, { method, headers: { ...(data === undefined ? {} : { "content-type": "application/json", origin }), ...(cookie ? { cookie } : {}), ...headers }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
}
const cookieOf = response => response.headers.get("set-cookie")?.split(";")[0];
async function signup(username) {
  const { POST } = await module("app/api/auth/signup/route.ts");
  const response = await POST(request("/api/auth/signup", { method: "POST", data: { username, displayName: `Local ${username}`, password } }));
  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  return { ...(await response.json()), cookie: cookieOf(response), response };
}

test("password hashing is salted, bounded and verifies without storing plaintext; recovery codes normalize safely", async () => {
  const { hashPassword, verifyPassword, randomToken, hashToken, matchesRecovery } = await module("app/lib/member-crypto.ts");
  const first = await hashPassword(password);
  assert.notEqual(first, await hashPassword(password));
  assert.match(first, /^scrypt\$16384\$8\$5\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("wrong password", first), false);
  assert.equal(await verifyPassword(password, null), false);
  assert.equal(await verifyPassword(password, "scrypt$100000000$8$5$x$x"), false);
  const code = randomToken();
  assert.match(code, /^[a-f0-9]{64}$/);
  assert.equal(matchesRecovery(code.toUpperCase().match(/.{1,8}/g).join("-"), hashToken(code)), true);
  assert.equal(matchesRecovery(randomToken(), hashToken(code)), false);
});

test("signup/login/me/logout protect credentials, use hashed secure cookies and reject cross-origin credential writes", async () => {
  const db = await database();
  try {
    const signupRoute = await module("app/api/auth/signup/route.ts");
    const blocked = await signupRoute.POST(request("/api/auth/signup", { method: "POST", data: { username: "blocked", displayName: "Blocked", password }, headers: { origin: "https://other.invalid" } }));
    assert.equal(blocked.status, 403);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM members").get().n, 0);
    const alice = await signup("Alice");
    assert.equal(alice.user.username, "alice");
    assert.deepEqual(Object.keys(alice.user).sort(), ["displayName", "id", "username"]);
    assert.match(alice.response.headers.get("set-cookie"), /HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
    const stored = db.prepare("SELECT * FROM members").get();
    assert.notEqual(stored.password_hash, password);
    assert.notEqual(stored.recovery_hash, alice.recoveryCode);
    assert.notEqual(db.prepare("SELECT token_hash FROM member_sessions").get().token_hash, alice.cookie.split("=")[1]);
    const me = await module("app/api/auth/me/route.ts");
    assert.equal((await (await me.GET(request("/api/auth/me", { headers: { "x-user-id": alice.user.id } }))).json()).user, null);
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: alice.cookie }))).json()).user.id, alice.user.id);
    const login = await module("app/api/auth/login/route.ts");
    const invalid = await login.POST(request("/api/auth/login", { method: "POST", data: { username: "alice", password: "wrong" } }));
    const absent = await login.POST(request("/api/auth/login", { method: "POST", data: { username: "unknown", password: "wrong" } }));
    assert.equal(invalid.status, 401);
    assert.deepEqual(await invalid.json(), await absent.json());
    const logged = await login.POST(request("/api/auth/login", { method: "POST", data: { username: "ALICE", password } }));
    assert.equal(logged.status, 200);
    assert.notEqual(cookieOf(logged), alice.cookie);
    const logout = await module("app/api/auth/logout/route.ts");
    const out = await logout.POST(request("/api/auth/logout", { method: "POST", data: {}, cookie: cookieOf(logged) }));
    assert.equal(out.status, 200);
    assert.match(out.headers.get("set-cookie"), /Max-Age=0/);
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: cookieOf(logged) }))).json()).user, null);
    db.prepare("UPDATE member_sessions SET expires_at = 0").run();
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: alice.cookie }))).json()).user, null);
  } finally { db.close(); }
});

test("recovery rotates its one-use code and password atomically, revokes every session and prevents stale login/reset races", async () => {
  const db = await database();
  try {
    const alice = await signup("alice");
    const { MemberStore } = await module("app/lib/member-store.ts");
    const { newSession } = await module("app/lib/member-auth.ts");
    const store = new MemberStore(globalThis.__memberTestDb);
    const oldCredentials = await store.credentials("alice");
    assert.equal(await store.createSession(oldCredentials, newSession()), true);
    const recover = await module("app/api/auth/recover/route.ts");
    const nextPassword = "a different testing password";
    const rejected = await recover.POST(request("/api/auth/recover", { method: "POST", data: { username: "alice", recoveryCode: "wrong", newPassword: nextPassword } }));
    assert.equal(rejected.status, 401);
    const response = await recover.POST(request("/api/auth/recover", { method: "POST", data: { username: "alice", recoveryCode: alice.recoveryCode, newPassword: nextPassword } }));
    assert.equal(response.status, 200);
    const recovered = await response.json();
    assert.notEqual(recovered.recoveryCode, alice.recoveryCode);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM member_sessions").get().n, 1);
    const me = await module("app/api/auth/me/route.ts");
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: alice.cookie }))).json()).user, null);
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: cookieOf(response) }))).json()).user.id, alice.user.id);
    assert.equal(await store.createSession(oldCredentials, newSession()), false);
    assert.equal(await store.recover(oldCredentials, "stale hash", "stale recovery hash", newSession()), false);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM member_sessions").get().n, 1);
    const replay = await recover.POST(request("/api/auth/recover", { method: "POST", data: { username: "alice", recoveryCode: alice.recoveryCode, newPassword: nextPassword } }));
    assert.equal(replay.status, 401);
    const login = await module("app/api/auth/login/route.ts");
    assert.equal((await login.POST(request("/api/auth/login", { method: "POST", data: { username: "alice", password } }))).status, 401);
    assert.equal((await login.POST(request("/api/auth/login", { method: "POST", data: { username: "alice", password: nextPassword } }))).status, 200);
  } finally { db.close(); }
});

test("real groups enforce member access, atomic capacity, idempotent membership and creator-only deletion", async () => {
  const db = await database();
  try {
    const alice = await signup("alice"), bob = await signup("bob"), carol = await signup("carol");
    const groups = await module("app/api/groups/route.ts");
    assert.equal((await groups.GET(request("/api/groups"))).status, 401);
    const created = await groups.POST(request("/api/groups", { method: "POST", cookie: alice.cookie, data: { title: "Local QA group", topic: "Maths", goal: "Learn together", level: "All levels", capacity: 2, weeklyHours: 3, availability: "Weekends", ownerId: bob.user.id } }));
    assert.equal(created.status, 201);
    const { group } = await created.json();
    assert.equal(group.ownerId, alice.user.id);
    assert.equal(group.memberCount, 1);
    assert.equal(group.isOwner, true);
    assert.equal(group.isMember, true);
    const context = { params: Promise.resolve({ id: group.id }) };
    const members = await module("app/api/groups/[id]/members/route.ts");
    const join = cookie => members.POST(request(`/api/groups/${group.id}/members`, { method: "POST", data: {}, cookie }), context);
    assert.equal((await join(bob.cookie)).status, 200);
    assert.equal((await join(bob.cookie)).status, 200);
    assert.equal((await join(carol.cookie)).status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM group_memberships WHERE group_id = ?").get(group.id).n, 2);
    const ownerLeave = await members.DELETE(request(`/api/groups/${group.id}/members`, { method: "DELETE", data: {}, cookie: alice.cookie }), context);
    assert.equal(ownerLeave.status, 409);
    const groupRoute = await module("app/api/groups/[id]/route.ts");
    assert.equal((await groupRoute.DELETE(request(`/api/groups/${group.id}`, { method: "DELETE", data: { ownerId: alice.user.id }, cookie: bob.cookie }), context)).status, 403);
    assert.equal((await members.DELETE(request(`/api/groups/${group.id}/members`, { method: "DELETE", data: { memberId: alice.user.id }, cookie: bob.cookie }), context)).status, 200);
    assert.equal((await join(carol.cookie)).status, 200);
    const listed = await (await groups.GET(request("/api/groups", { cookie: bob.cookie }))).json();
    assert.equal(listed.groups[0].isMember, false);
    assert.equal(listed.groups[0].memberCount, 2);
    assert.equal((await groupRoute.DELETE(request(`/api/groups/${group.id}`, { method: "DELETE", data: {}, cookie: alice.cookie }), context)).status, 200);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM group_memberships").get().n, 0);
    assert.equal((await join(bob.cookie)).status, 404);
  } finally { db.close(); }
});

test("roadmaps require accounts, persist by verified member and never expose legacy guest or another member's plan", async () => {
  const db = await database();
  try {
    const alice = await signup("alice"), bob = await signup("bob");
    const roadmap = await module("app/api/roadmap/route.ts");
    const plan = { inputs: { goal: "Learn maths", level: "Beginner", duration: 2, hours: 2, mode: "alone" }, weeks: [1, 2].map(week => ({ title: `Week ${week}`, milestone: "Practice", tasks: ["Study"], discussion: "Reflect", checkpoint: "Review" })), checked: [] };
    db.prepare("INSERT INTO saved_roadmaps (user_id, plan, updated_at) VALUES (?, ?, ?)").run("guest_legacy", JSON.stringify(plan), Date.now());
    assert.equal((await roadmap.GET(request("/api/roadmap"))).status, 401);
    assert.equal((await roadmap.PUT(request("/api/roadmap", { method: "PUT", data: plan }))).status, 401);
    const saved = await roadmap.PUT(request("/api/roadmap", { method: "PUT", data: { ...plan, userId: bob.user.id }, cookie: alice.cookie, headers: { "X-Co-efficient-Member": alice.user.id } }));
    assert.equal(saved.status, 200);
    assert.deepEqual((await (await roadmap.GET(request("/api/roadmap", { cookie: alice.cookie }))).json()).plan, plan);
    assert.equal((await (await roadmap.GET(request("/api/roadmap", { cookie: bob.cookie }))).json()).plan, null);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM saved_roadmaps").get().n, 2);
  } finally { db.close(); }
});

test("a previous tab's member ID cannot read or mutate another signed-in account, including logout", async () => {
  const db = await database();
  try {
    const alice = await signup("alice"), bob = await signup("bob");
    const previousIdentity = { "X-Co-efficient-Member": alice.user.id };
    const roadmap = await module("app/api/roadmap/route.ts");
    const plan = { inputs: { goal: "Alice's cached plan", level: "Beginner", duration: 2, hours: 2, mode: "alone" }, weeks: [1, 2].map(week => ({ title: `Week ${week}`, milestone: "Practice", tasks: ["Study"], discussion: "Reflect", checkpoint: "Review" })), checked: [] };
    const switchedWrite = await roadmap.PUT(request("/api/roadmap", { method: "PUT", data: plan, cookie: bob.cookie, headers: previousIdentity }));
    assert.equal(switchedWrite.status, 409);
    assert.equal((await switchedWrite.json()).code, "ACCOUNT_CHANGED");
    assert.equal((await roadmap.PUT(request("/api/roadmap", { method: "PUT", data: plan, cookie: bob.cookie }))).status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM saved_roadmaps").get().n, 0);
    assert.equal((await roadmap.GET(request("/api/roadmap", { cookie: bob.cookie, headers: previousIdentity }))).status, 409);
    const groups = await module("app/api/groups/route.ts");
    const input = { title: "Alice's cached group", topic: "Maths", goal: "Learn", level: "All levels", capacity: 3, weeklyHours: 2, availability: "Weekends" };
    assert.equal((await groups.POST(request("/api/groups", { method: "POST", data: input, cookie: bob.cookie, headers: previousIdentity }))).status, 409);
    assert.equal((await groups.GET(request("/api/groups", { cookie: bob.cookie, headers: previousIdentity }))).status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM learning_groups").get().n, 0);
    const created = await groups.POST(request("/api/groups", { method: "POST", data: input, cookie: alice.cookie, headers: previousIdentity }));
    const { group } = await created.json();
    const context = { params: Promise.resolve({ id: group.id }) };
    const memberships = await module("app/api/groups/[id]/members/route.ts");
    for (const method of ["POST", "DELETE"]) assert.equal((await memberships[method](request(`/api/groups/${group.id}/members`, { method, data: {}, cookie: bob.cookie, headers: previousIdentity }), context)).status, 409);
    const groupRoute = await module("app/api/groups/[id]/route.ts");
    assert.equal((await groupRoute.DELETE(request(`/api/groups/${group.id}`, { method: "DELETE", data: {}, cookie: bob.cookie, headers: previousIdentity }), context)).status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM group_memberships").get().n, 1);
    const logout = await module("app/api/auth/logout/route.ts");
    const switchedLogout = await logout.POST(request("/api/auth/logout", { method: "POST", data: {}, cookie: bob.cookie, headers: previousIdentity }));
    assert.equal(switchedLogout.status, 409);
    assert.equal(switchedLogout.headers.get("set-cookie"), null);
    const me = await module("app/api/auth/me/route.ts");
    assert.equal((await (await me.GET(request("/api/auth/me", { cookie: bob.cookie }))).json()).user.id, bob.user.id);
  } finally { db.close(); }
});

test("auth attempt counters reject excess attempts and reset in a new window", async () => {
  const db = await database();
  try {
    const { authRateLimit } = await module("app/lib/member-auth.ts");
    for (let i = 0; i < 8; i++) await authRateLimit(request("/api/auth/recover"), "recover", "alice");
    await assert.rejects(authRateLimit(request("/api/auth/recover"), "recover", "alice"), error => error.status === 429);
    db.prepare("UPDATE request_limits SET window_start = 0").run();
    await authRateLimit(request("/api/auth/recover"), "recover", "alice");
  } finally { db.close(); }
});
