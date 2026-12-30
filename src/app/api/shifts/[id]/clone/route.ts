import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { cloneShift } from "@/lib/schedule-store";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

// Manager-only one-click clone. cloneShift raises ApiError(404) when the
// source shift is missing and always creates an unassigned draft copy.
export async function POST(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, []);
    const result = await cloneShift(id);
    return NextResponse.json({ shift: result.shift, warnings: result.warnings }, { status: 201 });
  });
}
