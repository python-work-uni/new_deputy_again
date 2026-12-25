import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { publishAllDrafts } from "@/lib/schedule-store";
import { locationExists } from "@/lib/store";
import { parseWeekStartParam } from "@/lib/rostering-http";
import {
  expectInteger,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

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
    let locationId: number | undefined;
    if (hasOwn(body, "locationId") && body.locationId !== null && body.locationId !== undefined) {
      locationId = expectInteger(body.locationId, "locationId", { min: 1 });
      if (!await locationExists(locationId)) throw new ApiError(400, "Location does not exist");
    }
    const result = await publishAllDrafts({ weekStart, locationId });
    return NextResponse.json(result);
  });
}
