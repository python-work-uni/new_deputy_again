import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { createPayRunDraft, listPayRuns } from "@/lib/payroll-store";
import { expectDateString, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiManager();
    return NextResponse.json({ payRuns: await listPayRuns() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    const manager = await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["periodStart", "periodEnd"]);
    const periodStart = expectDateString(body.periodStart, "periodStart");
    const periodEnd = expectDateString(body.periodEnd, "periodEnd");
    const payRun = await createPayRunDraft({ periodStart, periodEnd, createdBy: manager.id });
    return NextResponse.json({ payRun }, { status: 201 });
  });
}
