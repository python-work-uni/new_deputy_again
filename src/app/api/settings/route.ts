import { NextResponse } from "next/server";
import { requireApiManager } from "@/lib/auth";
import { parseJsonBody, withApi } from "@/lib/errors";
import { getBusinessSettings, updateBusinessSettings, type BusinessSettings } from "@/lib/store";
import {
  expectCurrency,
  expectString,
  expectTimezone,
  expectWeekStart,
  hasOwn,
  rejectUnknownKeys,
} from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  return withApi(async () => {
    await requireApiManager();
    return NextResponse.json({ settings: await getBusinessSettings() });
  });
}

export async function PATCH(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, ["businessName", "timezone", "currency", "weekStart"]);

    const current = await getBusinessSettings();
    const next: BusinessSettings = {
      businessName: hasOwn(body, "businessName")
        ? expectString(body.businessName, "businessName", { maxLength: 120 })
        : current.businessName,
      timezone: hasOwn(body, "timezone") ? expectTimezone(body.timezone) : current.timezone,
      currency: hasOwn(body, "currency") ? expectCurrency(body.currency) : current.currency,
      weekStart: hasOwn(body, "weekStart") ? expectWeekStart(body.weekStart) : current.weekStart,
    };
    const settings = await updateBusinessSettings(next);
    return NextResponse.json({ settings });
  });
}
