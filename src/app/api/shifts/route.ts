import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { createShift, type ShiftWriteInput } from "@/lib/schedule-store";
import { areaExists, locationExists } from "@/lib/store";
import { expectTimeString } from "@/lib/rostering-http";
import {
  expectDateString,
  expectEnum,
  expectInteger,
  expectOptionalString,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const SHIFT_FIELDS = [
  "employeeId",
  "locationId",
  "areaId",
  "date",
  "startTime",
  "endTime",
  "breakMinutes",
  "notes",
  "status",
] as const;

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, SHIFT_FIELDS);

    let employeeId: number | null = null;
    if (hasOwn(body, "employeeId") && body.employeeId !== null && body.employeeId !== undefined) {
      employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
    }
    const locationId = expectInteger(body.locationId, "locationId", { min: 1 });
    if (!await locationExists(locationId)) throw new ApiError(400, "Location does not exist");
    const areaId = expectInteger(body.areaId, "areaId", { min: 1 });
    if (!await areaExists(areaId)) throw new ApiError(400, "Area does not exist");
    const date = expectDateString(body.date, "date");
    const startTime = expectTimeString(body.startTime, "startTime");
    const endTime = expectTimeString(body.endTime, "endTime");
    const breakMinutes = hasOwn(body, "breakMinutes")
      ? expectInteger(body.breakMinutes, "breakMinutes", { min: 0 })
      : 0;
    const notes = hasOwn(body, "notes")
      ? expectOptionalString(body.notes, "notes", { maxLength: 1000, allowEmpty: true })
      : "";
    const status = hasOwn(body, "status")
      ? expectEnum(body.status, "status", ["draft", "published"] as const)
      : "draft";

    const input: ShiftWriteInput = {
      employeeId,
      locationId,
      areaId,
      date,
      startTime,
      endTime,
      breakMinutes,
      notes,
      status,
    };
    const result = await createShift(input);
    return NextResponse.json({ shift: result.shift, warnings: result.warnings }, { status: 201 });
  });
}
