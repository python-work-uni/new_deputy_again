import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import {
  createPayCategory,
  listPayCategories,
} from "@/lib/pay-categories-store";
import {
  expectInteger,
  expectString,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiManager();
    return NextResponse.json({ payCategories: await listPayCategories() });
  });
}

export async function POST(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["name", "normalRateCents", "sundayRateCents", "publicHolidayRateCents"]);
    // Store validation trims the name and rejects invalid/duplicate names
    // with 400/409 before any row is written.
    const name = expectString(body.name, "name", { maxLength: 120 });
    const normalRateCents = expectInteger(body.normalRateCents, "normalRateCents", {
      min: 0,
    });
    const sundayRateCents = expectInteger(body.sundayRateCents, "sundayRateCents", {
      min: 0,
    });
    const publicHolidayRateCents = expectInteger(
      body.publicHolidayRateCents,
      "publicHolidayRateCents",
      { min: 0 },
    );
    const payCategory = await createPayCategory({
      name,
      normalRateCents,
      sundayRateCents,
      publicHolidayRateCents,
    });
    return NextResponse.json({ payCategory }, { status: 201 });
  });
}
