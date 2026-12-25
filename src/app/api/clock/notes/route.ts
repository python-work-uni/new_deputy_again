import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { updateClockNotes } from "@/lib/timesheet-store";
import { hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["notes"]);
    if (!hasOwn(body, "notes") || typeof body.notes !== "string") {
      throw new ApiError(400, "notes is required");
    }
    if (body.notes.length > 1000) throw new ApiError(400, "notes is too long");
    const session = await updateClockNotes(user.id, body.notes);
    return NextResponse.json({ session });
  });
}
