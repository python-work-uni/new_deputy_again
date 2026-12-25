import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { duplicateShift } from "@/lib/schedule-store";
import { expectTimeString } from "@/lib/rostering-http";
import {
  expectDateString,
  expectEnum,
  expectInteger,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";
import { getShiftById } from "@/lib/schedule-store";
import { ApiError } from "@/lib/errors";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const existing = await getShiftById(id);
    if (!existing) throw new ApiError(404, "Shift not found");
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["date", "startTime", "endTime", "employeeId", "status"]);
    const overrides: {
      date?: string;
      startTime?: string;
      endTime?: string;
      employeeId?: number | null;
      status?: "draft" | "published";
    } = {};
    if (hasOwn(body, "date")) overrides.date = expectDateString(body.date, "date");
    if (hasOwn(body, "startTime")) overrides.startTime = expectTimeString(body.startTime, "startTime");
    if (hasOwn(body, "endTime")) overrides.endTime = expectTimeString(body.endTime, "endTime");
    if (hasOwn(body, "employeeId")) {
      overrides.employeeId =
        body.employeeId === null || body.employeeId === undefined
          ? null
          : expectInteger(body.employeeId, "employeeId", { min: 1 });
    }
    if (hasOwn(body, "status")) {
      overrides.status = expectEnum(body.status, "status", ["draft", "published"] as const);
    }
    const result = await duplicateShift(id, overrides);
    return NextResponse.json({ shift: result.shift, warnings: result.warnings }, { status: 201 });
  });
}
