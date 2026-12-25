import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  createManualTimesheetEntry,
  listTimesheetEntries,
  validateEntryTiming,
} from "@/lib/timesheet-store";
import { parseOptionalWeekStartParam } from "@/lib/rostering-http";
import { formatsValidDate } from "@/lib/rostering";
import { getStaffById, locationExists, areaExists } from "@/lib/store";
import type { TimesheetStatus } from "@/lib/timesheets";
import {
  expectInteger,
  hasOwn,
  parseOptionalQueryInt,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const TIMESHEET_STATUSES: TimesheetStatus[] = ["pending", "approved", "rejected"];

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);

    const employeeIdParam = parseOptionalQueryInt(
      url.searchParams.get("employeeId"),
      "employeeId",
    );
    if (user.role !== "manager" && employeeIdParam !== undefined && employeeIdParam !== user.id) {
      throw new ApiError(403, "You can only view your own timesheets");
    }

    let employeeId: number | undefined;
    if (user.role === "manager") {
      if (employeeIdParam !== undefined) {
        if (!await getStaffById(employeeIdParam)) throw new ApiError(400, "Employee does not exist");
      }
      employeeId = employeeIdParam;
    } else {
      employeeId = user.id;
    }

    const weekStart = parseOptionalWeekStartParam(url.searchParams.get("weekStart"));

    let date: string | undefined;
    const dateRaw = url.searchParams.get("date");
    if (dateRaw !== null && dateRaw.trim() !== "") {
      const value = dateRaw.trim();
      if (!formatsValidDate(value)) {
        throw new ApiError(400, "date must be a valid date (YYYY-MM-DD)");
      }
      date = value;
    }

    const locationId = parseOptionalQueryInt(url.searchParams.get("locationId"), "locationId");
    if (locationId !== undefined && !await locationExists(locationId)) {
      throw new ApiError(400, "Location does not exist");
    }

    let status: TimesheetStatus | undefined;
    const statusRaw = url.searchParams.get("status");
    if (statusRaw !== null && statusRaw.trim() !== "") {
      const value = statusRaw.trim();
      if (!(TIMESHEET_STATUSES as string[]).includes(value)) {
        throw new ApiError(400, "status is invalid");
      }
      status = value as TimesheetStatus;
    }

    const qRaw = url.searchParams.get("q");
    const q = qRaw !== null && qRaw.trim() !== "" ? qRaw.trim() : undefined;

    const result = await listTimesheetEntries({ employeeId, weekStart, date, locationId, status, q });
    return NextResponse.json(result);
  });
}

const MANUAL_FIELDS = [
  "employeeId",
  "locationId",
  "areaId",
  "startedAt",
  "endedAt",
  "breakMinutes",
  "notes",
] as const;

export async function POST(request: Request) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, MANUAL_FIELDS);

    const employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
    const employee = await getStaffById(employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");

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
      employeeId,
      locationId,
      areaId,
      startedAt: timing.startedAt,
      endedAt: timing.endedAt,
      breakMinutes: timing.breakMinutes,
      payableMinutes: timing.payableMinutes,
      workDate: timing.workDate,
      notes: timing.notes,
      createdBy: manager.id,
    });
    return NextResponse.json({ entry }, { status: 201 });
  });
}
