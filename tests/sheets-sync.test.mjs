import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import { createHash, generateKeyPairSync, sign, verify, randomUUID } from 'node:crypto';
import ts from 'typescript';

// Disposable keys are generated in memory. Tests never use the production private key.
const keys = generateKeyPairSync('rsa', { modulusLength: 2048, publicExponent: 0x10001 });
const publicKey = keys.publicKey.export({ format: 'jwk' });
const privateKey = keys.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
const scriptSource = fs.readFileSync(new URL('../integrations/google-sheets/Code.gs', import.meta.url), 'utf8')
  .replace(/const PUBLIC_KEY_N = '[^']+';/, `const PUBLIC_KEY_N = '${publicKey.n}';`);
const helperSource = fs.readFileSync(new URL('../app/lib/sheets-sync.ts', import.meta.url), 'utf8');
const headers = ['Submission ID', 'Submitted at (UTC)', 'Submission type', 'Name', 'Email', 'WhatsApp phone', 'City', 'Occupation', 'Interests', 'Learning goal', 'Experience level', 'Availability', 'Privacy consent', 'Example group', 'Proposed interest', 'Preferred group size', 'Enquiry reason', 'Message', 'Completed', 'Difficulties', 'Help needed', 'Next step'];

function harness({ busy = false, existingHeaders = headers } = {}) {
  const rows = existingHeaders ? [Array.from(existingHeaders)] : [];
  let acquired = false, releaseCount = 0, writes = 0, textFormatted = false;
  const range = (row, column, rowCount, columnCount) => ({
    setNumberFormat(format) { assert.equal(format, '@'); textFormatted = true; return this; },
    setValues(values) {
      assert.equal(textFormatted, true, 'Rows must be formatted as text before writing.');
      assert.equal(values[0].length, columnCount);
      rows[row - 1] = Array.from(values[0]); writes++; return this;
    },
    getValues() { return rows.slice(row - 1, row - 1 + rowCount).map(values => values.slice(column - 1, column - 1 + columnCount)); },
    createTextFinder(value) {
      assert.equal(acquired, true, 'Dedupe must run under the same lock as append.');
      let entire = false;
      return { matchEntireCell(flag) { entire = flag; return this; }, findNext() {
        assert.equal(entire, true);
        return rows.slice(row - 1, row - 1 + rowCount).some(values => values[column - 1] === value) ? {} : null;
      } };
    },
  });
  const context = vm.createContext({
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      base64DecodeWebSafe: value => Array.from(Buffer.from(value, 'base64url'), byte => byte > 127 ? byte - 256 : byte),
      computeDigest: (algorithm, value, charset) => {
        assert.equal(algorithm, 'SHA_256'); assert.equal(charset, 'UTF_8');
        return Array.from(createHash('sha256').update(value, 'utf8').digest(), byte => byte > 127 ? byte - 256 : byte);
      },
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: value => ({ value, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({
      tryLock(ms) { assert.equal(ms, 10000); acquired = !busy; return acquired; },
      hasLock: () => acquired,
      releaseLock() { assert.equal(acquired, true); acquired = false; releaseCount++; },
    }) },
    SpreadsheetApp: {
      openById(id) { assert.equal(id, 'YOUR_SPREADSHEET_ID'); return {
        getSheetByName(name) { assert.equal(name, 'Registrations'); return { getLastRow: () => rows.length, getRange: range }; },
      }; },
      flush() { assert.equal(acquired, true); },
    },
  });
  vm.runInContext(scriptSource, context);
  return { context, rows, writes: () => writes, releases: () => releaseCount };
}

function submission(overrides = {}) {
  return { id: randomUUID(), createdAt: Date.now(), sentAt: Date.now(), kind: 'join', data: {
    name: 'Synthetic learner', email: 'learner@example.invalid', phone: '+91 98765 43210', city: 'Bengaluru', occupation: 'Student', interests: ['Coding', 'Design'], goal: 'Build a practice website', level: 'Beginner', availability: 'Weekends', consent: true,
  }, ...overrides };
}

function envelope(value) {
  const payload = JSON.stringify(value);
  return { payload, signature: sign('RSA-SHA256', Buffer.from(payload), keys.privateKey).toString('base64url') };
}

function post(h, body, type = 'application/json') {
  return JSON.parse(h.context.doPost({ postData: { contents: JSON.stringify(body), type } }).value);
}

test('Apps Script verifies a genuine signature and maps one complete registration to 22 text cells', () => {
  const h = harness(), value = submission();
  assert.deepEqual(post(h, envelope(value)), { ok: true, id: value.id });
  assert.equal(h.rows.length, 2); assert.equal(h.rows[1].length, 22);
  assert.equal(h.rows[1][0], value.id); assert.equal(h.rows[1][1], new Date(value.createdAt).toISOString());
  assert.equal(h.rows[1][3], value.data.name); assert.equal(h.rows[1][5], "'+91 98765 43210");
  assert.equal(h.rows[1][8], 'Coding, Design'); assert.equal(h.rows[1][12], 'Yes');
  assert.ok(h.rows[1].every(cell => typeof cell === 'string')); assert.equal(h.releases(), 1);
});

test('rejects tampering, unsigned requests, malformed signatures, stale or future timestamps, and nested data without writes', () => {
  const h = harness(), value = submission(), signed = envelope(value);
  for (const bad of [
    { ...signed, payload: signed.payload.replace('Synthetic learner', 'Changed learner') },
    { ...signed, signature: '' }, { ...signed, signature: '_'.repeat(342) },
    envelope(submission({ sentAt: Date.now() - 301000 })),
    envelope(submission({ sentAt: Date.now() + 301000 })),
    envelope(submission({ id: 'not-a-submission-id' })),
    envelope(submission({ kind: 'export' })),
    envelope(submission({ data: { name: { nested: 'unexpected' } } })),
  ]) assert.equal(post(h, bad).ok, false);
  assert.equal(post(h, signed, 'text/plain').ok, false);
  assert.equal(h.writes(), 0);
});

test('matching IDs are idempotent under the script lock; a busy lock cannot append', () => {
  const h = harness(), value = submission(), signed = envelope(value);
  assert.equal(post(h, signed).ok, true); assert.equal(post(h, signed).ok, true);
  assert.equal(h.writes(), 1); assert.equal(h.rows.length, 2); assert.equal(h.releases(), 2);
  const busy = harness({ busy: true });
  assert.equal(post(busy, signed).ok, false); assert.equal(busy.writes(), 0); assert.equal(busy.releases(), 0);
});

test('blocks formula injection and rejects incompatible existing headers', () => {
  const h = harness();
  const value = submission({ kind: 'contact', data: { name: '=HYPERLINK("https://example.invalid")', email: 'test@example.invalid', phone: '+123456789', reason: '  @example', message: '\t=1+1' } });
  assert.equal(post(h, envelope(value)).ok, true);
  assert.equal(h.rows[1][3][0], "'"); assert.equal(h.rows[1][16][0], "'"); assert.equal(h.rows[1][17][0], "'");
  const incompatible = harness({ existingHeaders: ['Unrelated data'] });
  assert.equal(post(incompatible, envelope(submission())).ok, false); assert.equal(incompatible.writes(), 0);
  assert.deepEqual(JSON.parse(h.context.doGet().value), { ok: true, service: 'Co-efficient registration receiver' });
});

let helperNumber = 0;
async function helper(config, development = false) {
  const source = helperSource.replace('import { env } from "cloudflare:workers";', `const env = ${JSON.stringify(config)};`).replaceAll('import.meta.env.DEV', development ? 'true' : 'false');
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true });
  const errors = (compiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
  assert.equal(errors.length, 0);
  return import(`data:text/javascript;base64,${Buffer.from(compiled.outputText + '\n//' + helperNumber++).toString('base64')}`);
}

const validConfig = { REGISTRATION_SIGNING_KEY: privateKey, REGISTRATION_SHEETS_URL: 'https://script.google.com/macros/s/test-deployment/exec' };
test('server helper signs the exact payload, follows the receiver redirect, and requires a matching acknowledgement', async () => {
  const original = globalThis.fetch;
  try {
    const receiver = harness(), value = submission(), { syncSubmissionToSheet } = await helper(validConfig);
    globalThis.fetch = async (url, options) => {
      assert.equal(url, validConfig.REGISTRATION_SHEETS_URL); assert.equal(options.method, 'POST'); assert.equal(options.redirect, 'follow');
      assert.ok(options.signal instanceof AbortSignal);
      const body = JSON.parse(options.body);
      assert.equal(verify('RSA-SHA256', Buffer.from(body.payload), keys.publicKey, Buffer.from(body.signature, 'base64url')), true);
      return Response.json(post(receiver, body));
    };
    await syncSubmissionToSheet(value);
    assert.equal(receiver.rows.length, 2);
    globalThis.fetch = async () => Response.json({ ok: true, id: randomUUID() });
    await assert.rejects(syncSubmissionToSheet(value), /could not finish saving/);
    globalThis.fetch = async () => new Response('Internal details must not escape', { status: 500 });
    await assert.rejects(syncSubmissionToSheet(value), error => error.message === 'We could not finish saving your details. Please try again.');
  } finally { globalThis.fetch = original; }
});

test('server refuses missing keys and non-Google destinations before any request; dev mock is inactive in production', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = () => { throw new Error('A rejected configuration must not reach fetch.'); };
    for (const config of [{}, { ...validConfig, REGISTRATION_SIGNING_KEY: '' }, { ...validConfig, REGISTRATION_SHEETS_URL: 'http://script.google.com/macros/s/test/exec' }, { ...validConfig, REGISTRATION_SHEETS_URL: 'https://script.google.com.attacker.invalid/macros/s/test/exec' }, { ...validConfig, REGISTRATION_SHEETS_URL: 'https://script.google.com/macros/s/test/exec?extra=1' }, { REGISTRATION_SHEETS_TEST_MODE: 'success' }]) {
      const { syncSubmissionToSheet } = await helper(config);
      await assert.rejects(syncSubmissionToSheet(submission()), /could not finish saving/);
    }
    const success = await helper({ REGISTRATION_SHEETS_TEST_MODE: 'success' }, true);
    await success.syncSubmissionToSheet(submission());
    const failure = await helper({ REGISTRATION_SHEETS_TEST_MODE: 'failure' }, true);
    await assert.rejects(failure.syncSubmissionToSheet(submission()), /could not finish saving/);
  } finally { globalThis.fetch = original; }
});
