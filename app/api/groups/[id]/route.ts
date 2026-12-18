import { memberRequestFailure, memberStore, requireMember } from "../../../lib/member-auth";
import { json, readJson, RequestError } from "../../validation";
import { enforceWriteLimit } from "../../write-limits";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await readJson(request, 1024);
    const member = await requireMember(request);
    await enforceWriteLimit(request, { userId: member.id, cookie: null });
    const { id } = await context.params;
    const store = memberStore();
    const group = await store.group(id, member.id);
    if (!group) throw new RequestError("This group could not be found.", 404);
    if (!group.isOwner) throw new RequestError("Only the group creator can delete this group.", 403);
    if (!await store.deleteGroup(id, member.id)) throw new RequestError("This group could not be found.", 404);
    return json({ ok: true });
  } catch (error) { return memberRequestFailure(error); }
}
