import { assertMemberIdentity, getMember, memberRequestFailure, memberStore, sessionToken, withMemberCookie } from "../../../lib/member-auth";
import { hashToken } from "../../../lib/member-crypto";
import { json, readJson } from "../../validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await readJson(request, 1024);
    const member = await getMember(request);
    if (member) assertMemberIdentity(request, member);
    const token = sessionToken(request);
    if (token) await memberStore().deleteSession(hashToken(token));
    return withMemberCookie(json({ ok: true }), request, null);
  } catch (error) { return memberRequestFailure(error); }
}
