import { getMember } from "../../../lib/member-auth";
import { json, requestFailure } from "../../validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try { return json({ user: await getMember(request) }); }
  catch (error) { return requestFailure(error); }
}
