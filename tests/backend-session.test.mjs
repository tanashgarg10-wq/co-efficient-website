import assert from "node:assert/strict";
import test from "node:test";
import { getVisitorSession, withVisitorCookie } from "../app/visitor-session.ts";

const request = (cookie, extra = {}) => new Request("https://co-efficient.example/api/roadmap", { headers: { ...(cookie ? { cookie } : {}), ...extra } });

test("anonymous browsers receive independent unpredictable private recovery cookies", async () => {
  const first = await getVisitorSession(request());
  const second = await getVisitorSession(request());
  assert.match(first.userId, /^guest_[a-f0-9]{64}$/);
  assert.notEqual(first.userId, second.userId);
  assert.match(first.cookie, /^coefficient_visitor=[a-f0-9]{64};/);
  for (const flag of ["HttpOnly", "SameSite=Lax", "Secure", "Path=/"]) assert.ok(first.cookie.includes(flag));
  assert.ok(!first.cookie.includes(first.userId));
  const response = withVisitorCookie(Response.json({ plan: null }), first);
  assert.equal(response.headers.get("set-cookie"), first.cookie);
});

test("existing browser cookie restores only its own identifier and ignores claimed account headers", async () => {
  const first = await getVisitorSession(request());
  const cookie = first.cookie.split(";")[0];
  const next = await getVisitorSession(request(cookie, { "oai-authenticated-user-id": "someone-else" }));
  assert.equal(next.userId, first.userId);
  assert.equal(next.cookie, null);
  const other = await getVisitorSession(request("coefficient_visitor=someone-else"));
  assert.notEqual(other.userId, first.userId);
  assert.notEqual(other.cookie, null);
});

test("loopback preview cookie is usable without weakening HTTPS cookie flags", async () => {
  const local = await getVisitorSession(new Request("http://127.0.0.1:5173/api/roadmap"));
  assert.ok(!local.cookie.includes("; Secure"));
  assert.ok(local.cookie.includes("HttpOnly"));
});
