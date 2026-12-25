import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  createOpenShiftRequest,
  getShiftById,
  listOpenShiftRequests,
  withdrawOpenShiftRequest,
} from "@/lib/schedule-store";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const shiftId = parseIdParam(rawId);
    if (!await getShiftById(shiftId)) throw new ApiError(404, "Shift not found");
    return NextResponse.json({ requests: await listOpenShiftRequests(shiftId) });
  });
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const shiftId = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, []);
    const result = await createOpenShiftRequest(shiftId, user);
    return NextResponse.json({ request: result.request }, { status: 201 });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const shiftId = parseIdParam(rawId);
    const result = await withdrawOpenShiftRequest(shiftId, user);
    return NextResponse.json(result);
  });
}
