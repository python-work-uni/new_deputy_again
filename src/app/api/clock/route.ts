import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { getClockContextForUser } from "@/lib/timesheet-store";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    const user = await requireApiUser();
    return NextResponse.json(getClockContextForUser(user.id));
  });
}
