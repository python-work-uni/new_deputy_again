import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, withApi } from "@/lib/errors";
import { listOpenShiftsForUser } from "@/lib/schedule-store";
import { parseOptionalWeekStartParam, parseQueryId } from "@/lib/rostering-http";
import { locationExists } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const locationId = parseQueryId(url.searchParams.get("locationId"), "locationId");
    if (locationId !== undefined && !await locationExists(locationId)) {
      throw new ApiError(400, "Location does not exist");
    }
    const weekStart = parseOptionalWeekStartParam(url.searchParams.get("weekStart"));
    return NextResponse.json(await listOpenShiftsForUser(user, { locationId, weekStart }));
  });
}
