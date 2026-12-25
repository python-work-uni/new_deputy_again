import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  getTimesheetEntryById,
  updateTimesheetEntryTiming,
  validateEntryTiming,
} from "@/lib/timesheet-store";
import { canTransitionTimesheetStatus } from "@/lib/timesheets";
import { hasOwn, parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const entry = await getTimesheetEntryById(id);
    if (!entry) throw new ApiError(404, "Timesheet entry not found");
    if (user.role !== "manager" && entry.employeeId !== user.id) {
      throw new ApiError(403, "You can only view your own timesheet entries");
    }
    return NextResponse.json({ entry });
  });
}

const EDITABLE_FIELDS = ["startedAt", "endedAt", "breakMinutes", "notes"] as const;

export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    const user = await requireApiUser();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const existing = await getTimesheetEntryById(id);
    if (!existing) throw new ApiError(404, "Timesheet entry not found");
    if (user.role !== "manager" && existing.employeeId !== user.id) {
      throw new ApiError(403, "You can only edit your own timesheet entries");
    }
    if (existing.payRunId !== null) {
      throw new ApiError(
        409,
        "Timesheet entry is locked in a finalised pay run and cannot be edited",
      );
    }
    const transition = canTransitionTimesheetStatus(existing.status, "edit");
    if (!transition.ok) throw new ApiError(409, transition.error ?? "Entry cannot be edited");

    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, EDITABLE_FIELDS);
    if (!EDITABLE_FIELDS.some((field) => hasOwn(body, field))) {
      throw new ApiError(400, "At least one editable field is required");
    }

    const timing = await validateEntryTiming({
      startedAt: hasOwn(body, "startedAt") ? body.startedAt : existing.startedAt,
      endedAt: hasOwn(body, "endedAt") ? body.endedAt : existing.endedAt,
      breakMinutes: hasOwn(body, "breakMinutes") ? body.breakMinutes : existing.breakMinutes,
      notes: hasOwn(body, "notes") ? body.notes : existing.notes,
    });
    const entry = await updateTimesheetEntryTiming(id, {
      startedAt: timing.startedAt,
      endedAt: timing.endedAt,
      breakMinutes: timing.breakMinutes,
      payableMinutes: timing.payableMinutes,
      workDate: timing.workDate,
      notes: timing.notes,
      editorId: user.id,
    });
    return NextResponse.json({ entry });
  });
}
