import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { bulkApproveTimesheetEntries } from "@/lib/timesheet-store";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["ids"]);
    if (!Array.isArray(body.ids)) throw new ApiError(400, "ids must be an array");
    if (body.ids.length === 0) throw new ApiError(400, "ids must not be empty");
    const ids: number[] = [];
    const seen = new Set<number>();
    for (const raw of body.ids) {
      if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1) {
        throw new ApiError(400, "ids must be positive integers");
      }
      if (seen.has(raw)) throw new ApiError(400, "ids must be unique");
      seen.add(raw);
      ids.push(raw);
    }
    const result = await bulkApproveTimesheetEntries(ids, manager.id);
    return NextResponse.json(result);
  });
}
