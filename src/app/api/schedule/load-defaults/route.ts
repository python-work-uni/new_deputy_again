import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { loadDefaultShifts } from "@/lib/schedule-store";
import { parseWeekStartParam } from "@/lib/rostering-http";
import { locationExists } from "@/lib/store";
import { expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["weekStart", "locationId"]);
    if (typeof body.weekStart !== "string") {
      throw new ApiError(400, "weekStart is required");
    }
    const weekStart = await parseWeekStartParam(body.weekStart);
    if (!hasOwn(body, "locationId")) {
      throw new ApiError(400, "locationId is required");
    }
    const locationId = expectInteger(body.locationId, "locationId", { min: 1 });
    if (!(await locationExists(locationId))) {
      throw new ApiError(400, "Location does not exist");
    }
    const result = await loadDefaultShifts({ weekStart, locationId });
    return NextResponse.json(result);
  });
}
