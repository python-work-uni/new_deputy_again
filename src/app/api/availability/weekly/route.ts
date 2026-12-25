import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { replaceWeeklyAvailability } from "@/lib/availability-store";
import {
  WEEKDAY_NAMES,
  isValidTimeString,
  timeToMinutes,
  type Weekday,
} from "@/lib/rostering";
import {
  expectBoolean,
  expectInteger,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

function parseOptionalTime(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !isValidTimeString(value)) {
    throw new ApiError(400, `${field} must be a valid HH:MM time`);
  }
  return value;
}

export async function PUT(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["employeeId", "weekly"]);
    if (hasOwn(body, "employeeId") && body.employeeId !== null && body.employeeId !== undefined) {
      const employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
      if (employeeId !== user.id) {
        throw new ApiError(403, "You can only update your own availability");
      }
    }
    if (!Array.isArray(body.weekly)) {
      throw new ApiError(400, "weekly must be an array of seven weekday entries");
    }
    if (body.weekly.length !== 7) {
      throw new ApiError(400, "weekly must contain exactly seven entries");
    }
    const seen = new Set<string>();
    const parsed: Array<{
      weekday: Weekday;
      available: boolean;
      startTime: string | null;
      endTime: string | null;
    }> = [];
    for (const raw of body.weekly) {
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        throw new ApiError(400, "Each weekly entry must be an object");
      }
      const entry = raw as Record<string, unknown>;
      rejectUnknownKeys(entry, ["weekday", "available", "startTime", "endTime"]);
      if (typeof entry.weekday !== "string" || !(WEEKDAY_NAMES as readonly string[]).includes(entry.weekday)) {
        throw new ApiError(400, "weekday must be one of monday..sunday");
      }
      const weekday = entry.weekday as Weekday;
      if (seen.has(weekday)) {
        throw new ApiError(400, `Duplicate weekday entry: ${weekday}`);
      }
      seen.add(weekday);
      const available = expectBoolean(entry.available, "available");
      const startTime = parseOptionalTime(entry.startTime, "startTime");
      const endTime = parseOptionalTime(entry.endTime, "endTime");
      if (available) {
        if ((startTime === null) !== (endTime === null)) {
          throw new ApiError(400, "Both startTime and endTime are required when availability hours are set");
        }
        if (startTime !== null && endTime !== null && timeToMinutes(startTime) >= timeToMinutes(endTime)) {
          throw new ApiError(400, "startTime must be before endTime");
        }
      } else if (startTime !== null || endTime !== null) {
        throw new ApiError(400, "Unavailable days cannot have availability hours");
      }
      parsed.push({ weekday, available, startTime, endTime });
    }
    if (seen.size !== 7) {
      throw new ApiError(400, "weekly must include every weekday exactly once");
    }
    return NextResponse.json(await replaceWeeklyAvailability(user.id, parsed));
  });
}
