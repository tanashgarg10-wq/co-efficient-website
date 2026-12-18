import { authRateLimit, loginSchema, memberStore, newSession, publicMember, withMemberCookie } from "../../../lib/member-auth";
import { verifyPassword } from "../../../lib/member-crypto";
import { json, readJson, RequestError, requestFailure } from "../../validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = loginSchema.parse(await readJson(request, 4096));
    await authRateLimit(request, "login", input.username);
    const store = memberStore();
    const member = await store.credentials(input.username);
    const valid = await verifyPassword(input.password, member?.passwordHash || null);
    if (!member || !valid) throw new RequestError("The username or password is incorrect.", 401);
    const session = newSession();
    if (!await store.createSession(member, session)) throw new RequestError("The username or password is incorrect.", 401);
    return withMemberCookie(json({ user: publicMember(member) }), request, session.token);
  } catch (error) { return requestFailure(error); }
}
