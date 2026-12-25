import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { startClockBreak } from "@/lib/timesheet-store";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withApi(async () => {
    const user = await requireApiUser();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, []);
    const result = await startClockBreak(user.id);
    return NextResponse.json(result, { status: 201 });
  });
}
