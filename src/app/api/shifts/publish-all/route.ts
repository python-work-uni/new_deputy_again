import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { publishAllDrafts, type PublishAllMode } from "@/lib/schedule-store";
import { locationExists } from "@/lib/store";
import { parseWeekStartParam } from "@/lib/rostering-http";
import {
  expectEnum,
  expectInteger,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

const PUBLISH_ALL_MODES = [
  "assigned",
  "assigned_and_delete_unassigned",
  "all",
] as const;

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["weekStart", "locationId", "mode"]);
    if (typeof body.weekStart !== "string") {
      throw new ApiError(400, "weekStart is required");
    }
    const weekStart = await parseWeekStartParam(body.weekStart);
    let locationId: number | undefined;
    if (hasOwn(body, "locationId") && body.locationId !== null && body.locationId !== undefined) {
      locationId = expectInteger(body.locationId, "locationId", { min: 1 });
      if (!(await locationExists(locationId))) throw new ApiError(400, "Location does not exist");
    }
    const defaults: { mode: PublishAllMode } = { mode: "assigned" };
    const mode: PublishAllMode = hasOwn(body, "mode")
      ? expectEnum(body.mode, "mode", PUBLISH_ALL_MODES)
      : defaults.mode;
    const result = await publishAllDrafts({ weekStart, locationId, mode });
    return NextResponse.json(result);
  });
}
