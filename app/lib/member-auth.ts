import { env } from "cloudflare:workers";
import { z } from "zod";
import { json, RequestError, requestFailure } from "../api/validation";
import { hashToken, randomToken } from "./member-crypto";
import { MemberStore, type Member, type SessionInput } from "./member-store";

export const MEMBER_COOKIE = "coefficient_member";
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const MEMBER_IDENTITY_HEADER = "X-Co-efficient-Member";

class MemberIdentityError extends RequestError {
  constructor() { super("Your signed-in account changed. Reload this page before continuing.", 409); }
}

export function memberRequestFailure(error: unknown): Response {
  return error instanceof MemberIdentityError ? json({ error: error.message, code: "ACCOUNT_CHANGED" }, 409) : requestFailure(error);
}

export function assertMemberIdentity(request: Request, member: Member, required = false): void {
  const expected = request.headers.get(MEMBER_IDENTITY_HEADER);
  if ((expected !== null && expected !== member.id) || (required && !expected)) throw new MemberIdentityError();
}
export const usernameSchema = z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9_.-]+$/, "Use 3–30 letters, numbers, dots, dashes or underscores.");
export const passwordSchema = z.string().min(12, "Use at least 12 characters.").max(128, "Use no more than 128 characters.");
export const signupSchema = z.object({ username: usernameSchema, displayName: z.string().trim().min(1).max(100), password: passwordSchema });
export const loginSchema = z.object({ username: usernameSchema, password: z.string().min(1).max(128) });
export const recoverySchema = z.object({ username: usernameSchema, recoveryCode: z.string().trim().min(1).max(160), newPassword: passwordSchema });
export const groupSchema = z.object({
  title: z.string().trim().min(1).max(100), topic: z.string().trim().min(1).max(100), goal: z.string().trim().min(1).max(1000),
  description: z.string().trim().max(2000).default(""), level: z.enum(["Beginner", "Intermediate", "Advanced", "All levels"]),
  capacity: z.number().int().min(2).max(12), weeklyHours: z.number().int().min(1).max(40), availability: z.string().trim().min(1).max(500),
});

export function memberStore(): MemberStore {
  if (!env.DB) throw new Error("Member storage unavailable");
  return new MemberStore(env.DB);
}

export function publicMember(member: Member): Member {
  return { id: member.id, username: member.username, displayName: member.displayName };
}

export function sessionToken(request: Request): string | null {
  const values = (request.headers.get("cookie") || "").split(";").map(part => part.trim()).filter(part => part.startsWith(`${MEMBER_COOKIE}=`));
  if (values.length !== 1) return null;
  const value = values[0].slice(MEMBER_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function newSession(now = Date.now()): SessionInput & { token: string } {
  const token = randomToken();
  return { token, tokenHash: hashToken(token), expiresAt: now + SESSION_SECONDS * 1000, createdAt: now };
}

export function withMemberCookie(response: Response, request: Request, token: string | null): Response {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append("Set-Cookie", `${MEMBER_COOKIE}=${token || ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${secure}`);
  return response;
}

export async function getMember(request: Request): Promise<Member | null> {
  const token = sessionToken(request);
  return token ? memberStore().sessionMember(hashToken(token), Date.now()) : null;
}

export async function requireMember(request: Request, requireIdentity = false): Promise<Member> {
  const member = await getMember(request);
  if (!member) throw new RequestError("Please sign in to access your member dashboard.", 401);
  assertMemberIdentity(request, member, requireIdentity);
  return member;
}

export async function authRateLimit(request: Request, action: "signup" | "login" | "recover", username: string): Promise<void> {
  const store = memberStore();
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const address = request.headers.get("cf-connecting-ip") || "local-preview";
  const ipMaximum = action === "login" ? 80 : 20;
  const usernameMaximum = action === "login" ? 12 : 8;
  for (const [key, maximum] of [
    [`auth_ip_${action}_${hashToken(address)}`, ipMaximum],
    [`auth_user_${action}_${hashToken(username)}`, usernameMaximum],
  ] as const) {
    if (await store.incrementLimit(key, now, windowMs) > maximum) throw new RequestError("Too many attempts. Please wait 15 minutes before trying again.", 429);
  }
}
