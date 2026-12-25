import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { approveLeaveRequest } from "@/lib/leave-store";
import { parseOptionalNote } from "@/lib/rostering-http";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const { id: rawId } = await context.params;
    const leaveId = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["note"]);
    const note = parseOptionalNote(body.note, "note");
    return NextResponse.json(await approveLeaveRequest(leaveId, manager.id, note));
  });
}
