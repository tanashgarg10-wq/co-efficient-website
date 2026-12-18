import { randomUUID } from "node:crypto";
import { authRateLimit, memberStore, newSession, publicMember, signupSchema, withMemberCookie } from "../../../lib/member-auth";
import { hashPassword, hashToken, randomToken } from "../../../lib/member-crypto";
import { json, readJson, RequestError, requestFailure } from "../../validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = signupSchema.parse(await readJson(request, 4096));
    await authRateLimit(request, "signup", input.username);
    const store = memberStore();
    if (await store.credentials(input.username)) throw new RequestError("That username is already taken. Please choose another.", 409);
    const recoveryCode = randomToken();
    const member = { id: randomUUID(), username: input.username, displayName: input.displayName, passwordHash: await hashPassword(input.password), recoveryHash: hashToken(recoveryCode) };
    const session = newSession();
    try { await store.createMember(member, session); }
    catch (error) {
      if (await store.credentials(input.username)) throw new RequestError("That username is already taken. Please choose another.", 409);
      throw error;
    }
    return withMemberCookie(json({ user: publicMember(member), recoveryCode }, 201), request, session.token);
  } catch (error) { return requestFailure(error); }
}
