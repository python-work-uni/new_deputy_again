import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { cancelLeaveRequest } from "@/lib/leave-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const leaveId = parseIdParam(rawId);
    return NextResponse.json(await cancelLeaveRequest(leaveId, user.id));
  });
}
