import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { assignOpenShift } from "@/lib/schedule-store";
import { expectInteger, hasOwn, parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const shiftId = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["employeeId", "requestId"]);
    let employeeId: number | undefined;
    let requestId: number | undefined;
    if (hasOwn(body, "employeeId") && body.employeeId !== null && body.employeeId !== undefined) {
      employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
    }
    if (hasOwn(body, "requestId") && body.requestId !== null && body.requestId !== undefined) {
      requestId = expectInteger(body.requestId, "requestId", { min: 1 });
    }
    if (employeeId === undefined && requestId === undefined) {
      throw new ApiError(400, "employeeId or requestId is required");
    }
    const result = await assignOpenShift(shiftId, { employeeId, requestId });
    return NextResponse.json(result);
  });
}
