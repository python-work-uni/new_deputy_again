import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { ApiError, withApi } from "@/lib/errors";
import { assertEmployeeExists, getAvailability } from "@/lib/availability-store";
import { parseQueryId } from "@/lib/rostering-http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const employeeIdParam = parseQueryId(url.searchParams.get("employeeId"), "employeeId");
    let targetId: number;
    if (user.role === "manager") {
      if (employeeIdParam === undefined) {
        throw new ApiError(400, "employeeId is required");
      }
      targetId = employeeIdParam;
      await assertEmployeeExists(targetId);
    } else {
      if (employeeIdParam !== undefined && employeeIdParam !== user.id) {
        throw new ApiError(403, "You can only view your own availability");
      }
      targetId = user.id;
    }
    return NextResponse.json(await getAvailability(targetId));
  });
}
