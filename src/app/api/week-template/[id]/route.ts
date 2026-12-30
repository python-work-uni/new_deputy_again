import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import {
  deleteWeekTemplateSlot,
  updateWeekTemplateSlot,
} from "@/lib/week-template-store";
import { parseIdParam, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

// Manager-only template slot item. Store validation raises ApiError(400) for
// invalid payloads and ApiError(404) when the slot is missing.
export async function PATCH(request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["areaId", "startTime", "endTime", "breakMinutes", "activeDays"]);
    const slot = await updateWeekTemplateSlot(id, body);
    return NextResponse.json({ slot });
  });
}

export async function DELETE(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await deleteWeekTemplateSlot(id);
    return NextResponse.json({ ok: true, deletedSlotId: result.deletedSlotId });
  });
}
