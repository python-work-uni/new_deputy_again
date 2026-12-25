import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { withApi } from "@/lib/errors";
import { unpublishShift } from "@/lib/schedule-store";
import { parseIdParam } from "@/lib/validation";

export const runtime = "nodejs";

interface IdContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: IdContext) {
  return withApi(async () => {
    await requireApiManager();
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId);
    const result = await unpublishShift(id);
    return NextResponse.json({ shift: result.shift, warnings: result.warnings });
  });
}
