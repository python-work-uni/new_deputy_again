import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { approveTimesheetEntry } from "@/lib/timesheet-store";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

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
    rejectUnknownKeys(body, []);
    const entry = await approveTimesheetEntry(id, manager.id);
    return NextResponse.json({ entry });
  });
}
