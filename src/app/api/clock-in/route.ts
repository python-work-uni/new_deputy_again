import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { clockInEmployee } from "@/lib/timesheet-store";
import { expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

function parseOptionalNotes(body: Record<string, unknown>): string {
  if (!hasOwn(body, "notes")) return "";
  if (typeof body.notes !== "string") throw new ApiError(400, "notes must be a string");
  if (body.notes.length > 1000) throw new ApiError(400, "notes is too long");
  return body.notes;
}

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["shiftId", "locationId", "areaId", "notes"]);

    const hasShift = hasOwn(body, "shiftId");
    const hasLocation = hasOwn(body, "locationId");
    const hasArea = hasOwn(body, "areaId");
    if (hasShift && (hasLocation || hasArea)) {
      throw new ApiError(400, "Provide either shiftId or locationId and areaId");
    }
    const notes = parseOptionalNotes(body);
    let session;
    if (hasShift) {
      const shiftId = expectInteger(body.shiftId, "shiftId", { min: 1 });
      session = await clockInEmployee(user.id, { shiftId, notes });
    } else if (hasLocation && hasArea) {
      const locationId = expectInteger(body.locationId, "locationId", { min: 1 });
      const areaId = expectInteger(body.areaId, "areaId", { min: 1 });
      session = await clockInEmployee(user.id, { locationId, areaId, notes });
    } else {
      throw new ApiError(400, "Provide either shiftId or locationId and areaId");
    }
    return NextResponse.json({ session }, { status: 201 });
  });
}
