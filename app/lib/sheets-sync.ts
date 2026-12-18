/// <reference types="vite/client" />
import { env } from "cloudflare:workers";

type SheetSubmission = { id: string; kind: string; data: Record<string, unknown>; createdAt: number };
type SheetEnvironment = {
  REGISTRATION_SHEETS_URL?: string;
  REGISTRATION_SIGNING_KEY?: string;
  REGISTRATION_SHEETS_TEST_MODE?: string;
};

const failure = () => new Error("We could not finish saving your details. Please try again.");
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let cachedKeySource: string | undefined;
let cachedKey: Promise<CryptoKey> | undefined;

function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length > 4096) throw failure();
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

function importKey(value: string) {
  if (cachedKeySource !== value || !cachedKey) {
    cachedKeySource = value;
    cachedKey = crypto.subtle.importKey("pkcs8", decodeKey(value), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  return cachedKey;
}

function base64url(bytes: Uint8Array) {
  let value = "";
  for (const byte of bytes) value += String.fromCharCode(byte);
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function readReceipt(response: Response): Promise<unknown> {
  if (!response.ok || !response.body) throw failure();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "", size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 4096) { await reader.cancel(); throw failure(); }
      text += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}

// Only the server holds the signing key. The destination has its public counterpart.
export async function syncSubmissionToSheet(submission: SheetSubmission): Promise<void> {
  const config = env as typeof env & SheetEnvironment;
  if (import.meta.env.DEV && config.REGISTRATION_SHEETS_TEST_MODE) {
    if (config.REGISTRATION_SHEETS_TEST_MODE === "success") return;
    throw failure();
  }
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    if (!config.REGISTRATION_SHEETS_URL || !config.REGISTRATION_SIGNING_KEY) throw failure();
    const destination = new URL(config.REGISTRATION_SHEETS_URL);
    if (destination.protocol !== "https:" || destination.hostname !== "script.google.com" || destination.port || destination.username || destination.password || destination.search || destination.hash || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(destination.pathname)) throw failure();
    if (!uuid.test(submission.id) || !["join", "proposal", "contact", "checkin"].includes(submission.kind) || !Number.isSafeInteger(submission.createdAt) || !submission.data || typeof submission.data !== "object" || Array.isArray(submission.data)) throw failure();
    const payload = JSON.stringify({ id: submission.id, kind: submission.kind, data: submission.data, createdAt: submission.createdAt, sentAt: Date.now() });
    if (new TextEncoder().encode(payload).length > 24_000) throw failure();
    const key = await importKey(config.REGISTRATION_SIGNING_KEY);
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(payload));
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 20_000);
    const response = await fetch(destination.href, {
      method: "POST", redirect: "follow", signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload, signature: base64url(new Uint8Array(signature)) }),
    });
    const receipt = await readReceipt(response) as { ok?: unknown; id?: unknown };
    if (receipt?.ok !== true || receipt.id !== submission.id) throw failure();
  } catch {
    // A failed destination response never confirms registration or reveals private details.
    throw failure();
  } finally { if (timeout !== undefined) clearTimeout(timeout); }
}
