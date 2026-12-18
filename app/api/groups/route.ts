import { randomUUID } from "node:crypto";
import { groupSchema, memberRequestFailure, memberStore, requireMember } from "../../lib/member-auth";
import { json, readJson, RequestError } from "../validation";
import { enforceWriteLimit } from "../write-limits";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    return json({ groups: await memberStore().groups(member.id) });
  } catch (error) { return memberRequestFailure(error); }
}

export async function POST(request: Request) {
  try {
    const input = groupSchema.parse(await readJson(request, 12_000));
    const member = await requireMember(request);
    await enforceWriteLimit(request, { userId: member.id, cookie: null });
    const group = await memberStore().createGroup(randomUUID(), member.id, input, Date.now());
    if (!group) throw new RequestError("You can own up to 20 groups.", 409);
    return json({ group }, 201);
  } catch (error) { return memberRequestFailure(error); }
}
