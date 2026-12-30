import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import {
  createWeekTemplateSlot,
  listWeekTemplateSlots,
} from "@/lib/week-template-store";
import { rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

// Manager-only week template collection. Allow-listed fields And validation
// errors (400) are enforced by the store and mapped by withApi.
export async function GET() {
  return withApi(async () => {
    await requireApiManager();
    const slots = await listWeekTemplateSlots();
    return NextResponse.json({ slots });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["areaId", "startTime", "endTime", "breakMinutes", "activeDays"]);
    const slot = await createWeekTemplateSlot(body);
    return NextResponse.json({ slot }, { status: 201 });
  });
}
