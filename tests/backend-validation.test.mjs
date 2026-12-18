import assert from "node:assert/strict";
import test from "node:test";
import { readJson, recordSchema, roadmapSchema, RequestError, formValidationDetails, requestFailure } from "../app/api/validation.ts";
import { communityFormData } from "../app/lib/community-form.ts";

const submission = { requestId: crypto.randomUUID(), kind: "contact", data: { name: "Test learner", email: "learner@example.com", reason: "A question", message: "How can I take part?" } };
const makeRequest = (body, headers = {}) => new Request("https://co-efficient.example/api/records", {
  method: "POST", headers: { "Content-Type": "application/json", ...headers }, body,
});

test("accepts a valid enquiry but strips supplied ownership fields", () => {
  const result = recordSchema.parse({ ...submission, userId: "another-user", data: { ...submission.data, userId: "another-user" } });
  assert.deepEqual(result, submission);
});

test("registration requires contact details, consent, a valid phone, and request ID", () => {
  const valid = { requestId: crypto.randomUUID(), kind: "join", data: { name: "Test learner", email: "learner@example.com", phone: "+91 98765 43210", city: "Bengaluru", occupation: "Student", interests: ["Coding"], goal: "Build a personal webpage", level: "Beginner", availability: "Weekends", consent: true } };
  assert.equal(recordSchema.safeParse(valid).success, true);
  for (const override of [{ phone: "123" }, { phone: "abc1234567" }, { consent: false }, { city: "" }, { occupation: "" }]) {
    assert.equal(recordSchema.safeParse({ ...valid, data: { ...valid.data, ...override } }).success, false);
  }
  assert.equal(recordSchema.safeParse({ ...valid, requestId: "existing-record" }).success, false);
  assert.equal(recordSchema.safeParse({ ...valid, website: "https://spam.example" }).success, false);
});

test("rejects incomplete forms, malformed emails, and unreasonable group sizes", () => {
  assert.equal(recordSchema.safeParse({ ...submission, data: { ...submission.data, email: "bad-email" } }).success, false);
  assert.equal(recordSchema.safeParse({ kind: "join", data: { name: "Learner", email: "learner@example.com", interests: [] } }).success, false);
  assert.equal(recordSchema.safeParse({ kind: "proposal", data: { interest: "Coding", goal: "Build a webpage", level: "Beginner", availability: "Sundays", size: 99 } }).success, false);
});

test("rejects cross-origin writes before parsing", async () => {
  await assert.rejects(readJson(makeRequest(JSON.stringify(submission), { Origin: "https://unrelated.example" }), 20_000), error => error instanceof RequestError && error.status === 403);
});

test("rejects form encoding and malformed JSON", async () => {
  await assert.rejects(readJson(makeRequest("name=someone", { "Content-Type": "application/x-www-form-urlencoded" }), 20_000), error => error instanceof RequestError && error.status === 415);
  await assert.rejects(readJson(makeRequest("{broken"), 20_000), error => error instanceof RequestError && error.status === 400);
});

test("enforces actual stream length even without a Content-Length header", async () => {
  await assert.rejects(readJson(makeRequest(JSON.stringify({ message: "x".repeat(101) })), 100), error => error instanceof RequestError && error.status === 413);
});

test("accepts same-origin JSON", async () => {
  assert.deepEqual(await readJson(makeRequest(JSON.stringify(submission), { Origin: "https://co-efficient.example" }), 20_000), submission);
});

test("completed registration normalizes pasted input and ignores autofill extras", () => {
  const fields = new FormData();
  for (const [key, value] of Object.entries({name:'  Test learner  ',email:' learner@example.com ',phone:'＋９１ ９８７６５ ４３２１０',city:' Bengaluru ',occupation:' Student ',goal:'Build a webpage',level:'Beginner',availability:'Weekends',consent:'yes',website:'autofilled.example',userId:'another-user'})) fields.set(key,value);
  fields.append('interests','Coding'); fields.append('interests','Design');
  const data = communityFormData('join',fields);
  const parsed = recordSchema.parse({kind:'join',requestId:crypto.randomUUID(),website:'',data});
  assert.equal(parsed.data.name,'Test learner');
  assert.equal(parsed.data.phone,'+91 98765 43210');
  assert.deepEqual(parsed.data.interests,['Coding','Design']);
  assert.equal('website' in data,false); assert.equal('userId' in data,false);
});

test("invalid registrations return actionable field errors without submitted private values", async () => {
  const result = recordSchema.safeParse({kind:'join',requestId:crypto.randomUUID(),data:{name:'Private Test Name',email:'private-invalid-email',phone:'123',city:' ',occupation:'Student',interests:[],goal:'Learn',level:'',availability:'Weekends',consent:false}});
  assert.equal(result.success,false);
  const detail = formValidationDetails(result.error);
  assert.match(detail.fieldErrors.email,/email address/);
  assert.match(detail.fieldErrors.phone,/7–15 digits/);
  assert.equal(detail.fieldErrors.city,'City is required.');
  assert.equal(detail.fieldErrors.interests,'Choose at least one interest.');
  assert.equal(detail.fieldErrors.consent,'Tick the consent box to continue.');
  const response = requestFailure(result.error);
  assert.equal(response.status,400);
  assert.deepEqual(await response.json(),detail);
  assert.doesNotMatch(JSON.stringify(detail),/Private Test Name|private-invalid-email/);
});

test("roadmap progress must reference real tasks and match its duration", () => {
  const week = { title: "Getting started", milestone: "First practice", tasks: ["Try one exercise"], discussion: "What was confusing?", checkpoint: "Review the time budget" };
  const plan = { inputs: { goal: "Learn coding", level: "Beginner", duration: 2, hours: 2, mode: "group" }, weeks: [week, week], checked: ["0-0"] };
  assert.equal(roadmapSchema.safeParse(plan).success, true);
  assert.equal(roadmapSchema.safeParse({ ...plan, checked: ["0-9"] }).success, false);
  assert.equal(roadmapSchema.safeParse({ ...plan, checked: ["0-0", "0-0"] }).success, false);
  assert.equal(roadmapSchema.safeParse({ ...plan, inputs: { ...plan.inputs, duration: 3 } }).success, false);
});
