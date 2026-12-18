import { authRateLimit, memberStore, newSession, publicMember, recoverySchema, withMemberCookie } from "../../../lib/member-auth";
import { hashPassword, hashToken, matchesRecovery, randomToken } from "../../../lib/member-crypto";
import { json, readJson, RequestError, requestFailure } from "../../validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = recoverySchema.parse(await readJson(request, 4096));
    await authRateLimit(request, "recover", input.username);
    const store = memberStore();
    const member = await store.credentials(input.username);
    const valid = matchesRecovery(input.recoveryCode, member?.recoveryHash || null);
    if (!member || !valid) throw new RequestError("The username or recovery code is incorrect.", 401);
    const recoveryCode = randomToken();
    const session = newSession();
    if (!await store.recover(member, await hashPassword(input.newPassword), hashToken(recoveryCode), session)) {
      throw new RequestError("The username or recovery code is incorrect.", 401);
    }
    return withMemberCookie(json({ user: publicMember(member), recoveryCode }), request, session.token);
  } catch (error) { return requestFailure(error); }
}
