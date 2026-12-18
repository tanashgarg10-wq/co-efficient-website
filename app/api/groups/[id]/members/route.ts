import { memberRequestFailure, memberStore, requireMember } from "../../../../lib/member-auth";
import { json, readJson, RequestError } from "../../../validation";
import { enforceWriteLimit } from "../../../write-limits";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    await readJson(request, 1024);
    const member = await requireMember(request);
    await enforceWriteLimit(request, { userId: member.id, cookie: null });
    const { id } = await context.params;
    const group = await memberStore().joinGroup(id, member.id, Date.now());
    if (!group) throw new RequestError("This group could not be found.", 404);
    if (!group.isMember) throw new RequestError("This group is full. Please choose another group.", 409);
    return json({ group });
  } catch (error) { return memberRequestFailure(error); }
}

export async function DELETE(request: Request, context: Context) {
  try {
    await readJson(request, 1024);
    const member = await requireMember(request);
    await enforceWriteLimit(request, { userId: member.id, cookie: null });
    const { id } = await context.params;
    const group = await memberStore().leaveGroup(id, member.id);
    if (!group) throw new RequestError("This group could not be found.", 404);
    if (group.isOwner) throw new RequestError("The group creator must remain in their group.", 409);
    return json({ group });
  } catch (error) { return memberRequestFailure(error); }
}
