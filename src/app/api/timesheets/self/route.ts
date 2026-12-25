import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { areaExists, locationExists } from "@/lib/store";
import { createManualTimesheetEntry, validateEntryTiming } from "@/lib/timesheet-store";
import { expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

const SELF_FIELDS = ["locationId", "areaId", "startedAt", "endedAt", "breakMinutes", "notes"] as const;

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    if (user.role !== "employee") {
      throw new ApiError(403, "Employees must use this endpoint for their own timesheet entries");
    }
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, SELF_FIELDS);

    const locationId = expectInteger(body.locationId, "locationId", { min: 1 });
    if (!await locationExists(locationId)) throw new ApiError(400, "Location does not exist");
    const areaId = expectInteger(body.areaId, "areaId", { min: 1 });
    if (!await areaExists(areaId)) throw new ApiError(400, "Area does not exist");

    const timing = await validateEntryTiming({
      startedAt: hasOwn(body, "startedAt") ? body.startedAt : undefined,
      endedAt: hasOwn(body, "endedAt") ? body.endedAt : undefined,
      breakMinutes: hasOwn(body, "breakMinutes") ? body.breakMinutes : 0,
      notes: hasOwn(body, "notes") ? body.notes : "",
    });

    const entry = await createManualTimesheetEntry({
      employeeId: user.id,
      locationId,
      areaId,
      startedAt: timing.startedAt,
      endedAt: timing.endedAt,
      breakMinutes: timing.breakMinutes,
      payableMinutes: timing.payableMinutes,
      workDate: timing.workDate,
      notes: timing.notes,
      createdBy: user.id,
    });
    return NextResponse.json({ entry }, { status: 201 });
  });
}
