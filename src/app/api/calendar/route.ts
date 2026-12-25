import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { listCalendar } from "@/lib/schedule-store";
import { parseWeekStartParam } from "@/lib/rostering-http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const weekStart = await parseWeekStartParam(url.searchParams.get("weekStart"));
    const data = await listCalendar(user.id, weekStart);
    return NextResponse.json(data);
  });
}
