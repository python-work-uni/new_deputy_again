import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { createPublicHoliday, listPublicHolidays } from "@/lib/payroll-store";
import { expectDateString, expectString, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiUser();
    return NextResponse.json({ holidays: await listPublicHolidays() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["date", "name"]);
    const date = expectDateString(body.date, "date");
    const name = expectString(body.name, "name", { maxLength: 120 });
    const holiday = await createPublicHoliday({ date, name });
    return NextResponse.json({ holiday }, { status: 201 });
  });
}
