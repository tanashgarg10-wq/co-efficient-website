// Co-efficient registrations. Deploy as a V8 web app, executing as its owner.
// This key is public. The private signing key exists only in the Site's secrets.
const PUBLIC_KEY_N = 'YOUR_RSA_PUBLIC_MODULUS';
const PUBLIC_KEY_E = 'AQAB';
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';
const HEADERS = ['Submission ID', 'Submitted at (UTC)', 'Submission type', 'Name', 'Email', 'WhatsApp phone', 'City', 'Occupation', 'Interests', 'Learning goal', 'Experience level', 'Availability', 'Privacy consent', 'Example group', 'Proposed interest', 'Preferred group size', 'Enquiry reason', 'Message', 'Completed', 'Difficulties', 'Help needed', 'Next step'];

function response_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() { return response_({ ok: true, service: 'Co-efficient registration receiver' }); }

function bytes_(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('invalid');
  return Utilities.base64DecodeWebSafe(value + '='.repeat((4 - value.length % 4) % 4)).map(function(byte) { return byte & 255; });
}

function integer_(bytes) {
  let result = BigInt(0);
  for (const byte of bytes) result = (result << BigInt(8)) | BigInt(byte);
  return result;
}

function power_(base, exponent, modulus) {
  let result = BigInt(1);
  while (exponent > BigInt(0)) {
    if (exponent & BigInt(1)) result = (result * base) % modulus;
    base = (base * base) % modulus;
    exponent >>= BigInt(1);
  }
  return result;
}

function validSignature_(payload, signature) {
  try {
    if (typeof signature !== 'string' || signature.length !== 342) return false;
    const modulusBytes = bytes_(PUBLIC_KEY_N), signatureBytes = bytes_(signature);
    if (modulusBytes.length !== 256 || signatureBytes.length !== 256) return false;
    const modulus = integer_(modulusBytes), exponent = integer_(bytes_(PUBLIC_KEY_E));
    const signed = integer_(signatureBytes);
    if (exponent !== BigInt(65537) || signed >= modulus || modulus < (BigInt(1) << BigInt(2047))) return false;
    let decoded = power_(signed, exponent, modulus);
    const encoded = new Array(256).fill(0);
    for (let i = 255; i >= 0; i--) { encoded[i] = Number(decoded & BigInt(255)); decoded >>= BigInt(8); }
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, payload, Utilities.Charset.UTF_8).map(function(byte) { return byte & 255; });
    const prefix = '3031300d060960864801650304020105000420'.match(/../g).map(function(byte) { return parseInt(byte, 16); });
    const expected = [0, 1].concat(new Array(202).fill(255), [0], prefix, digest);
    let difference = 0;
    for (let i = 0; i < 256; i++) difference |= encoded[i] ^ expected[i];
    return difference === 0;
  } catch (_) { return false; }
}

function validSubmission_(submission) {
  if (!submission || typeof submission !== 'object' || Array.isArray(submission)) return false;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submission.id || '')) return false;
  if (['join', 'proposal', 'contact', 'checkin'].indexOf(submission.kind) < 0) return false;
  if (!Number.isSafeInteger(submission.sentAt) || Math.abs(Date.now() - submission.sentAt) > 300000) return false;
  if (!Number.isSafeInteger(submission.createdAt) || submission.createdAt < 0 || submission.createdAt > Date.now() + 300000) return false;
  const data = submission.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length > 24) return false;
  for (const name of Object.keys(data)) {
    const value = data[name];
    if (typeof value === 'string') { if (value.length > 5000) return false; }
    else if (typeof value === 'number') { if (!Number.isFinite(value)) return false; }
    else if (typeof value === 'boolean') { /* Consent. */ }
    else if (name === 'interests' && Array.isArray(value) && value.length <= 12 && value.every(function(item) { return typeof item === 'string' && item.length <= 80; })) { /* Interests. */ }
    else return false;
  }
  return true;
}

function cell_(value) {
  let text = value === undefined || value === null ? '' : String(value);
  // Preserve phone prefixes and prevent spreadsheet formula interpretation.
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function row_(submission) {
  const data = submission.data;
  return [submission.id, new Date(submission.createdAt).toISOString(), submission.kind,
    data.name, data.email, data.phone, data.city, data.occupation,
    Array.isArray(data.interests) ? data.interests.join(', ') : '', data.goal,
    data.level, data.availability, data.consent === true ? 'Yes' : '', data.groupId,
    data.interest, data.size, data.reason, data.message, data.completed,
    data.difficult, data.help, data.next].map(cell_);
}

function doPost(event) {
  let lock;
  try {
    const contents = event && event.postData && event.postData.contents;
    const type = event && event.postData && event.postData.type;
    if (typeof contents !== 'string' || contents.length > 32000 || typeof type !== 'string' || !/^application\/json(?:;|$)/i.test(type)) return response_({ ok: false, error: 'invalid_request' });
    const envelope = JSON.parse(contents);
    if (!envelope || typeof envelope.payload !== 'string' || envelope.payload.length > 24000 || !validSignature_(envelope.payload, envelope.signature)) return response_({ ok: false, error: 'invalid_request' });
    const submission = JSON.parse(envelope.payload);
    if (!validSubmission_(submission)) return response_({ ok: false, error: 'invalid_request' });
    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return response_({ ok: false, error: 'temporarily_unavailable' });
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Registrations');
    if (!sheet) throw new Error('unavailable');
    let lastRow = sheet.getLastRow();
    if (lastRow === 0) {
      sheet.getRange(1, 1, 1, HEADERS.length).setNumberFormat('@').setValues([HEADERS]);
      lastRow = 1;
    } else {
      const currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
      if (currentHeaders.some(function(value, i) { return value !== HEADERS[i]; })) throw new Error('unavailable');
    }
    if (lastRow > 1 && sheet.getRange(2, 1, lastRow - 1, 1).createTextFinder(submission.id).matchEntireCell(true).findNext()) return response_({ ok: true, id: submission.id });
    sheet.getRange(lastRow + 1, 1, 1, HEADERS.length).setNumberFormat('@').setValues([row_(submission)]);
    SpreadsheetApp.flush();
    return response_({ ok: true, id: submission.id });
  } catch (_) { return response_({ ok: false, error: 'temporarily_unavailable' }); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
