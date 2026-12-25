import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { rejectTimesheetEntry } from "@/lib/timesheet-store";
import { expectString, parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["reason"]);
    const reason = expectString(body.reason, "reason", { maxLength: 1000 });
    const entry = await rejectTimesheetEntry(id, manager.id, reason);
    return NextResponse.json({ entry });
  });
}
