import { NextResponse } from "next/server";
import { requireApiManager, requireApiUser } from "@/lib/auth";
import { ApiError, parseJsonBody, withApi } from "@/lib/errors";
import {
  getPayrollSettingsRecord,
  getTaxRulesRecord,
  updatePayrollSettingsRecord,
  type PayrollSettingsRecord,
} from "@/lib/payroll-store";
import { expectInteger, hasOwn, rejectUnknownKeys } from "@/lib/validation";

export const runtime = "nodejs";

const SETTING_FIELDS = [
  "superRateBps",
  "overtimeThresholdMinutes",
  "overtimeMultiplierBps",
  "weekdayMultiplierBps",
  "saturdayMultiplierBps",
  "sundayMultiplierBps",
  "publicHolidayMultiplierBps",
] as const;

export async function GET() {
  return withApi(async () => {
    await requireApiUser();
    return NextResponse.json({
      settings: await getPayrollSettingsRecord(),
      taxRules: await getTaxRulesRecord(),
    });
  });
}

export async function PATCH(request: Request) {
  return withApi(async () => {
    await requireApiManager();
    const body = await parseJsonBody(request);
    rejectUnknownKeys(body, SETTING_FIELDS);
    if (!SETTING_FIELDS.some((field) => hasOwn(body, field))) {
      throw new ApiError(400, "At least one payroll setting is required");
    }

    const updates: Partial<Omit<PayrollSettingsRecord, "updatedAt">> = {};
    if (hasOwn(body, "superRateBps")) {
      updates.superRateBps = expectInteger(body.superRateBps, "superRateBps", {
        min: 0,
        max: 10000,
      });
    }
    if (hasOwn(body, "overtimeThresholdMinutes")) {
      updates.overtimeThresholdMinutes = expectInteger(
        body.overtimeThresholdMinutes,
        "overtimeThresholdMinutes",
        { min: 1, max: 1440 },
      );
    }
    if (hasOwn(body, "overtimeMultiplierBps")) {
      updates.overtimeMultiplierBps = expectInteger(
        body.overtimeMultiplierBps,
        "overtimeMultiplierBps",
        { min: 10000, max: 40000 },
      );
    }
    if (hasOwn(body, "weekdayMultiplierBps")) {
      updates.weekdayMultiplierBps = expectInteger(
        body.weekdayMultiplierBps,
        "weekdayMultiplierBps",
        { min: 10000, max: 50000 },
      );
    }
    if (hasOwn(body, "saturdayMultiplierBps")) {
      updates.saturdayMultiplierBps = expectInteger(
        body.saturdayMultiplierBps,
        "saturdayMultiplierBps",
        { min: 10000, max: 50000 },
      );
    }
    if (hasOwn(body, "sundayMultiplierBps")) {
      updates.sundayMultiplierBps = expectInteger(
        body.sundayMultiplierBps,
        "sundayMultiplierBps",
        { min: 10000, max: 50000 },
      );
    }
    if (hasOwn(body, "publicHolidayMultiplierBps")) {
      updates.publicHolidayMultiplierBps = expectInteger(
        body.publicHolidayMultiplierBps,
        "publicHolidayMultiplierBps",
        { min: 10000, max: 50000 },
      );
    }

    const settings = await updatePayrollSettingsRecord(updates);
    return NextResponse.json({ settings });
  });
}
