import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  deleteShift,
  getShiftById,
  getShiftWithWarnings,
  updateShift,
  type ShiftWriteInput,
} from "@/lib/schedule-store";
import { areaExists, locationExists } from "@/lib/store";
import { expectTimeString } from "@/lib/rostering-http";
import {
  expectDateString,
  expectEnum,
  expectInteger,
  expectOptionalString,
  hasOwn,
  parseIdParam,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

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

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await getShiftWithWarnings(id);
    if (!result) throw new ApiError(404, "Shift not found");
    if (user.role !== "manager" && result.shift.status !== "published") {
      throw new ApiError(404, "Shift not found");
    }
    return NextResponse.json({ shift: result.shift, warnings: result.warnings });
  });
}

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const existing = await getShiftById(id);
    if (!existing) throw new ApiError(404, "Shift not found");
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, SHIFT_FIELDS);

    let employeeId = existing.employeeId;
    if (hasOwn(body, "employeeId")) {
      employeeId =
        body.employeeId === null || body.employeeId === undefined
          ? null
          : expectInteger(body.employeeId, "employeeId", { min: 1 });
    }
    let locationId = existing.locationId;
    if (hasOwn(body, "locationId")) {
      locationId = expectInteger(body.locationId, "locationId", { min: 1 });
      if (!await locationExists(locationId)) throw new ApiError(400, "Location does not exist");
    }
    let areaId = existing.areaId;
    if (hasOwn(body, "areaId")) {
      areaId = expectInteger(body.areaId, "areaId", { min: 1 });
      if (!await areaExists(areaId)) throw new ApiError(400, "Area does not exist");
    }
    const date = hasOwn(body, "date") ? expectDateString(body.date, "date") : existing.date;
    const startTime = hasOwn(body, "startTime")
      ? expectTimeString(body.startTime, "startTime")
      : existing.startTime;
    const endTime = hasOwn(body, "endTime")
      ? expectTimeString(body.endTime, "endTime")
      : existing.endTime;
    const breakMinutes = hasOwn(body, "breakMinutes")
      ? expectInteger(body.breakMinutes, "breakMinutes", { min: 0 })
      : existing.breakMinutes;
    const notes = hasOwn(body, "notes")
      ? expectOptionalString(body.notes, "notes", { maxLength: 1000, allowEmpty: true })
      : existing.notes;
    const status = hasOwn(body, "status")
      ? expectEnum(body.status, "status", ["draft", "published"] as const)
      : existing.status;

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
    const result = await updateShift(id, input);
    return NextResponse.json({ shift: result.shift, warnings: result.warnings });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    await deleteShift(id);
    return NextResponse.json({ ok: true });
  });
}
