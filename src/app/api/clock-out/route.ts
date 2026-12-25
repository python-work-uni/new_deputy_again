import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { clockOutEmployee } from "@/lib/timesheet-store";
import { hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["notes"]);
    let notes: string | undefined;
    if (hasOwn(body, "notes")) {
      if (typeof body.notes !== "string") throw new ApiError(400, "notes must be a string");
      if (body.notes.length > 1000) throw new ApiError(400, "notes is too long");
      notes = body.notes;
    }
    const result = await clockOutEmployee(user.id, notes);
    return NextResponse.json(result);
  });
}
