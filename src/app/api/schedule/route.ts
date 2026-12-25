import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { listSchedule } from "@/lib/schedule-store";
import { parseWeekStartParam, parseQueryId } from "@/lib/rostering-http";
import { locationExists } from "@/lib/store";
import { ApiError } from "@/lib/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const weekStart = await parseWeekStartParam(url.searchParams.get("weekStart"));
    const locationId = parseQueryId(url.searchParams.get("locationId"), "locationId");
    const employeeId = parseQueryId(url.searchParams.get("employeeId"), "employeeId");
    const areaId = parseQueryId(url.searchParams.get("areaId"), "areaId");
    if (locationId !== undefined && !await locationExists(locationId)) {
      throw new ApiError(400, "Location does not exist");
    }
    const q = url.searchParams.get("q") ?? undefined;
    const data = await listSchedule({
      role: user.role,
      weekStart,
      locationId,
      employeeId,
      areaId,
      q,
    });
    return NextResponse.json(data);
  });
}
