import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 5;
const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: 32 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${key.toString("hex")}`;
}

// A fixed valid hash makes an unknown username take the same expensive path.
const DUMMY_HASH = `scrypt$16384$8$5$${"00".repeat(16)}$${"00".repeat(32)}`;

export async function verifyPassword(password: string, encoded: string | null): Promise<boolean> {
  const parts = (encoded || DUMMY_HASH).split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt" || parts[1] !== "16384" || parts[2] !== "8" || parts[3] !== "5" || !/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{64}$/.test(parts[5])) return false;
  const actual = await derive(password, Buffer.from(parts[4], "hex"));
  return timingSafeEqual(actual, Buffer.from(parts[5], "hex")) && encoded !== null;
}

export function randomToken(): string { return randomBytes(32).toString("hex"); }
export function hashToken(value: string): string { return createHash("sha256").update(value).digest("hex"); }
export function matchesRecovery(code: string, expectedHash: string | null): boolean {
  const actual = Buffer.from(hashToken(code.replace(/[\s-]/g, "").toLowerCase()), "hex");
  const expected = /^[a-f0-9]{64}$/.test(expectedHash || "") ? Buffer.from(expectedHash!, "hex") : Buffer.alloc(32);
  return timingSafeEqual(actual, expected) && expectedHash !== null;
}
