import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import { addDateBlock } from "@/lib/availability-store";
import { expectDateString, expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["employeeId", "date"]);
    if (hasOwn(body, "employeeId") && body.employeeId !== null && body.employeeId !== undefined) {
      const employeeId = expectInteger(body.employeeId, "employeeId", { min: 1 });
      if (employeeId !== user.id) {
        throw new ApiError(403, "You can only update your own unavailable dates");
      }
    }
    const date = expectDateString(body.date, "date");
    const dateBlock = await addDateBlock(user.id, date);
    return NextResponse.json({ dateBlock }, { status: 201 });
  });
}
