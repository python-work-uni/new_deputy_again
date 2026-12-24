/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  cleanupPhase4,
  createApprovedEntryFor,
  createHoliday,
  createPayRunRaw,
  csvHeaderColumns,
  csvToRows,
  centsToAud,
  deleteAdjustmentRaw,
  deleteHolidayRaw,
  deletePayRunRaw,
  exportPayRunCsvRaw,
  exportPayRunCsvText,
  finalisePayRunRaw,
  getPayRun,
  getPayRunRaw,
  getPayslip,
  getPayrollSettings,
  listPayRuns,
  listPayslips,
  minutesToHours,
  snapshotPhase4,
  updateAdjustmentRaw,
} from "./support/phase4";
import { createManualEntryFor, patchTimesheetRaw, rejectTimesheet, reopenTimesheetRaw } from "./support/phase3";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { queryOne } from "./support/db";

// AC-25 / AC-26 / AC-27 / AC-33 API: draft pay-run preview inclusion
// (approved in-range unlinked only), golden-vector arithmetic, adjustments,
// recalc after settings/holiday changes, validation, draft delete, finalise
// atomicity/idempotency, sequential run numbers, snapshot immutability,
// timesheet locking, duplicate/re-run exclusion, payslips, CSV and
// payslip_issued notifications.

function employeeRow(payRun: Record<string, any>, employeeId: number): Record<string, any> {
  const row = (payRun.employees as Array<Record<string, any>>).find(
    (item) => Number(item.employeeId) === employeeId,
  );
  expect(row, `pay run ${payRun.id} must include employee ${employeeId}`).toBeTruthy();
  return row!;
}

function dbCount(sql: string, ...params: any[]): number {
  return Number(queryOne(sql, ...params)?.count ?? 0);
}

test("AC-25 / AC-26 / AC-27 / AC-33 API: draft preview includes only approved in-range unlinked timesheets, computes ordinary/overtime/penalty/super/PAYG, supports adjustments, recalc after settings/holidays and draft delete", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-03-05";
    const periodEnd = "2029-03-11";

    const tessaMon = await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-03-05",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 preview tessa mon" },
    );
    const owenTue = await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-03-06",
      "09:00",
      "19:00",
      { breakMinutes: 0, notes: "P4 preview owen tue" },
    );
    const owenPending = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-03-07",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 preview pending excluded" },
    );
    const tessaRejected = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-03-08",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 preview rejected excluded" },
    );
    await rejectTimesheet(manager, tessaRejected.id, "Not approved for payroll");
    const owenOutOfRange = await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-03-12",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 preview out of range" },
    );

    // Invalid draft creation payloads -> 400 no rows created.
    const invalidDraftPayloads: Array<Record<string, unknown>> = [
      { periodStart, periodEnd, extra: true },
      { periodStart: "2029-03-11", periodEnd: "2029-03-05" },
      { periodStart: "2029-02-30", periodEnd: periodEnd },
      { periodStart: "not-a-date", periodEnd },
      { periodStart },
      { periodEnd },
      {},
      { periodStart: "2029-01-01", periodEnd: "2030-01-05" },
    ];
    const runsBefore = (await listPayRuns(manager)).length;
    for (const payload of invalidDraftPayloads) {
      expectJsonError(await createPayRunRaw(manager, payload), 400);
    }
    expect((await listPayRuns(manager)).length).toBe(runsBefore);

    // Create draft preview.
    const draft = (await createPayRunRaw(manager, { periodStart, periodEnd }));
    const payRun = expectJsonContent(draft, 201).payRun as Record<string, any>;
    expect(payRun.periodStart).toBe(periodStart);
    expect(payRun.periodEnd).toBe(periodEnd);
    expect(payRun.status).toBe("draft");
    expect(payRun.runNumber).toBeNull();
    expect(payRun.periodDays).toBe(7);
    expect(payRun.finalisedAt).toBeNull();
    expect(payRun.createdByName).toBe("Maya Lin");

    // Only the two approved in-range unlinked entries are included.
    const employeeIds = (payRun.employees as Array<any>).map((e) => Number(e.employeeId));
    expect(employeeIds).toEqual([owenId, tessaId].sort((a, b) => a - b));
    expect(payRun.employees.length).toBe(2);

    const owen = employeeRow(payRun, owenId);
    expect(owen.employeeName).toBe("Owen Patel");
    expect(owen.email).toBe("owen@kestrel.test");
    expect(owen.hourlyRateCents).toBe(3250);
    expect(owen.ordinaryMinutes).toBe(480);
    expect(owen.overtimeMinutes).toBe(120);
    expect(owen.ordinaryPayCents).toBe(26000);
    expect(owen.overtimePayCents).toBe(9750);
    expect(owen.allowancesCents).toBe(0);
    expect(owen.deductionsCents).toBe(0);
    expect(owen.grossCents).toBe(35750);
    expect(owen.taxableGrossCents).toBe(35750);
    expect(owen.superCents).toBe(3120);
    expect(owen.paygCents).toBe(850);
    expect(owen.netCents).toBe(34900);
    expect(owen.payslipId).toBeNull();
    expect(owen.timesheetEntryIds).toEqual([Number(owenTue.id)]);
    expect(owen.days).toEqual([
      {
        workDate: "2029-03-06",
        dayType: "weekday",
        minutes: 600,
        ordinaryMinutes: 480,
        overtimeMinutes: 120,
        ordinaryPayCents: 26000,
        overtimePayCents: 9750,
      },
    ]);

    const tessa = employeeRow(payRun, tessaId);
    expect(tessa.employeeName).toBe("Tessa Brooks");
    expect(tessa.email).toBe("tessa@kestrel.test");
    expect(tessa.hourlyRateCents).toBe(3000);
    expect(tessa.ordinaryMinutes).toBe(480);
    expect(tessa.overtimeMinutes).toBe(0);
    expect(tessa.ordinaryPayCents).toBe(24000);
    expect(tessa.overtimePayCents).toBe(0);
    expect(tessa.grossCents).toBe(24000);
    expect(tessa.superCents).toBe(2880);
    expect(tessa.paygCents).toBe(480);
    expect(tessa.netCents).toBe(23520);
    expect(tessa.timesheetEntryIds).toEqual([Number(tessaMon.id)]);
    expect(tessa.days).toEqual([
      {
        workDate: "2029-03-05",
        dayType: "weekday",
        minutes: 480,
        ordinaryMinutes: 480,
        overtimeMinutes: 0,
        ordinaryPayCents: 24000,
        overtimePayCents: 0,
      },
    ]);

    expect(payRun.totals).toEqual({
      employeeCount: 2,
      ordinaryMinutes: 960,
      overtimeMinutes: 120,
      ordinaryPayCents: 50000,
      overtimePayCents: 9750,
      allowancesCents: 0,
      deductionsCents: 0,
      grossCents: 59750,
      taxableGrossCents: 59750,
      superCents: 6000,
      paygCents: 1330,
      netCents: 58420,
    });
    // Pending/rejected/out-of-range entries are excluded.
    const includedIds = (payRun.employees as Array<any>).flatMap((e) => e.timesheetEntryIds as number[]);
    expect(includedIds).not.toContain(Number(owenPending.id));
    expect(includedIds).not.toContain(Number(tessaRejected.id));
    expect(includedIds).not.toContain(Number(owenOutOfRange.id));

    // Preview GET/recalculate never mutates timesheets or creates payslips.
    expect(dbCount("SELECT COUNT(*) AS count FROM payslips WHERE pay_run_id = ?", payRun.id)).toBe(0);
    const tessaBefore = queryOne(
      "SELECT status, pay_run_id, updated_at FROM timesheet_entries WHERE id = ?",
      tessaMon.id,
    );
    const detail1 = await getPayRun(manager, payRun.id);
    expect(detail1.totals).toEqual(payRun.totals);
    const recalc1 = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun;
    expect(recalc1.totals).toEqual(payRun.totals);
    const tessaAfter = queryOne(
      "SELECT status, pay_run_id, updated_at FROM timesheet_entries WHERE id = ?",
      tessaMon.id,
    );
    expect(tessaAfter).toEqual(tessaBefore);
    expect(Number(tessaAfter?.pay_run_id ?? 0) === 0 || tessaAfter?.pay_run_id === null).toBe(true);
    expect(dbCount("SELECT COUNT(*) AS count FROM timesheet_entries WHERE id IN (?, ?) AND pay_run_id IS NOT NULL", tessaMon.id, owenTue.id)).toBe(0);

    // Holiday change affects draft recalculation but not finalised snapshots (snapshot immutability covered further below).
    const holiday = await createHoliday(manager, { date: "2029-03-05", name: "Kestrel Day Preview" });
    const withHoliday = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun as Record<string, any>;
    const tessaHoliday = employeeRow(withHoliday, tessaId);
    expect(tessaHoliday.days[0].dayType).toBe("public_holiday");
    expect(tessaHoliday.ordinaryPayCents).toBe(60000);
    expect(tessaHoliday.overtimePayCents).toBe(0);
    expect(tessaHoliday.superCents).toBe(7200);
    expect(tessaHoliday.grossCents).toBe(60000);
    expect(employeeRow(withHoliday, owenId).ordinaryPayCents).toBe(26000);
    const delHoliday = await deleteHolidayRaw(manager, holiday.id);
    expectJsonContent(delHoliday, 200);
    const withoutHoliday = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun as Record<string, any>;
    expect(employeeRow(withoutHoliday, tessaId).ordinaryPayCents).toBe(24000);
    expect(employeeRow(withoutHoliday, tessaId).superCents).toBe(2880);

    // Settings change affects draft recalculation live.
    expectJsonContent(
      await manager.patch("/api/payroll/settings", { data: { superRateBps: 1500 } }),
      200,
    );
    const superChanged = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun as Record<string, any>;
    expect(employeeRow(superChanged, tessaId).superCents).toBe(3600);
    expect(employeeRow(superChanged, owenId).superCents).toBe(3900);
    expectJsonContent(
      await manager.patch("/api/payroll/settings", { data: { superRateBps: 1200 } }),
      200,
    );

    // Adjustments validation -> 400 no rows created.
    const invalidAdjustments: Array<Record<string, unknown>> = [
      { employeeId: tessaId, type: "allowance", label: "Missing amount" },
      { employeeId: tessaId, type: "bonus", label: "Bad type", amountCents: 100 },
      { employeeId: tessaId, type: "allowance", label: "", amountCents: 100 },
      { employeeId: tessaId, type: "allowance", label: "   ", amountCents: 100 },
      { employeeId: tessaId, type: "allowance", label: "x".repeat(121), amountCents: 100 },
      { employeeId: tessaId, type: "allowance", label: "Zero", amountCents: 0 },
      { employeeId: tessaId, type: "allowance", label: "Negative", amountCents: -100 },
      { employeeId: tessaId, type: "allowance", label: "Float", amountCents: 10.5 },
      { employeeId: 999_999, type: "allowance", label: "Unknown employee", amountCents: 100 },
      { employeeId: tessaId, type: "allowance", label: "Unknown key", amountCents: 100, extra: true },
    ];
    for (const payload of invalidAdjustments) {
      expectJsonError(
        await manager.post(`/api/payroll/pay-runs/${payRun.id}/adjustments`, { data: payload }),
        400,
      );
    }
    expect(dbCount("SELECT COUNT(*) AS count FROM pay_run_adjustments WHERE pay_run_id = ?", payRun.id)).toBe(0);
    expectJsonError(
      await manager.post("/api/payroll/pay-runs/999999/adjustments", {
        data: { employeeId: tessaId, type: "allowance", label: "Unknown run", amountCents: 100 },
      }),
      404,
    );

    // Add allowance/deduction lines: allowance adds to gross/taxable, deduction post-tax only.
    const tessaAllowance = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/adjustments`, {
        data: { employeeId: tessaId, type: "allowance", label: "Meal allowance", amountCents: 5000 },
      }),
      201,
    ).adjustment;
    expect(tessaAllowance.payRunId).toBe(payRun.id);
    expect(tessaAllowance.employeeId).toBe(tessaId);
    expect(tessaAllowance.type).toBe("allowance");
    expect(tessaAllowance.label).toBe("Meal allowance");
    expect(tessaAllowance.amountCents).toBe(5000);
    expect(Number.isFinite(Date.parse(String(tessaAllowance.createdAt)))).toBe(true);
    const tessaDeduction = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/adjustments`, {
        data: { employeeId: tessaId, type: "deduction", label: "Union fee", amountCents: 2000 },
      }),
      201,
    ).adjustment;
    const owenAllowance = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/adjustments`, {
        data: { employeeId: owenId, type: "allowance", label: "Travel", amountCents: 10000 },
      }),
      201,
    ).adjustment;

    const adjusted = await getPayRun(manager, payRun.id);
    const tessaAdjusted = employeeRow(adjusted, tessaId);
    expect(tessaAdjusted.allowancesCents).toBe(5000);
    expect(tessaAdjusted.deductionsCents).toBe(2000);
    expect(tessaAdjusted.grossCents).toBe(29000);
    expect(tessaAdjusted.taxableGrossCents).toBe(29000);
    expect(tessaAdjusted.superCents, "allowances and deductions must not affect super base").toBe(2880);
    expect(tessaAdjusted.paygCents).toBe(580);
    expect(tessaAdjusted.netCents).toBe(29000 - 580 - 2000);
    expect((tessaAdjusted.adjustments as Array<any>).map((a) => [a.type, a.label, a.amountCents])).toEqual([
      ["allowance", "Meal allowance", 5000],
      ["deduction", "Union fee", 2000],
    ]);
    const owenAdjusted = employeeRow(adjusted, owenId);
    expect(owenAdjusted.ordinaryPayCents).toBe(26000);
    expect(owenAdjusted.overtimePayCents).toBe(9750);
    expect(owenAdjusted.allowancesCents).toBe(10000);
    expect(owenAdjusted.deductionsCents).toBe(0);
    expect(owenAdjusted.grossCents).toBe(45750);
    expect(owenAdjusted.taxableGrossCents).toBe(45750);
    expect(owenAdjusted.superCents, "super excludes overtime and allowances").toBe(3120);
    expect(owenAdjusted.paygCents).toBe(2650);
    expect(owenAdjusted.netCents).toBe(45750 - 2650);
    expect(adjusted.totals).toEqual({
      employeeCount: 2,
      ordinaryMinutes: 960,
      overtimeMinutes: 120,
      ordinaryPayCents: 50000,
      overtimePayCents: 9750,
      allowancesCents: 15000,
      deductionsCents: 2000,
      grossCents: 74750,
      taxableGrossCents: 74750,
      superCents: 6000,
      paygCents: 3230,
      netCents: 69520,
    });
    const recalc2 = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun;
    expect(recalc2.totals).toEqual(adjusted.totals);

    // Edit/delete adjustments and recalc.
    expectJsonError(
      await updateAdjustmentRaw(manager, payRun.id, tessaAllowance.id, { amountCents: 0 }),
      400,
    );
    expectJsonError(
      await updateAdjustmentRaw(manager, payRun.id, tessaAllowance.id, { label: "   " }),
      400,
    );
    expectJsonError(
      await updateAdjustmentRaw(manager, payRun.id, tessaAllowance.id, { extra: 1 }),
      400,
    );
    expectJsonError(
      await updateAdjustmentRaw(manager, payRun.id, 999_999, { label: "Unknown" }),
      404,
    );
    const editedAllowance = expectJsonContent(
      await updateAdjustmentRaw(manager, payRun.id, tessaAllowance.id, {
        label: "Meal allowance v2",
        amountCents: 6000,
      }),
      200,
    ).adjustment;
    expect(editedAllowance.label).toBe("Meal allowance v2");
    expect(editedAllowance.amountCents).toBe(6000);
    expectJsonContent(await deleteAdjustmentRaw(manager, payRun.id, tessaDeduction.id), 200);
    expectJsonContent(await deleteAdjustmentRaw(manager, payRun.id, owenAllowance.id), 200);
    expectJsonError(
      await deleteAdjustmentRaw(manager, payRun.id, 999_999),
      404,
    );
    const finalPreview = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${payRun.id}/recalculate`, { data: {} }),
      200,
    ).payRun as Record<string, any>;
    const tessaFinal = employeeRow(finalPreview, tessaId);
    expect(tessaFinal.allowancesCents).toBe(6000);
    expect(tessaFinal.deductionsCents).toBe(0);
    expect(tessaFinal.grossCents).toBe(30000);
    expect(tessaFinal.superCents).toBe(2880);
    expect(tessaFinal.paygCents).toBe(600);
    expect(tessaFinal.netCents).toBe(29400);
    expect(tessaFinal.adjustments.length).toBe(1);
    const owenFinal = employeeRow(finalPreview, owenId);
    expect(owenFinal.allowancesCents).toBe(0);
    expect(owenFinal.grossCents).toBe(35750);
    expect(owenFinal.paygCents).toBe(850);
    expect(owenFinal.netCents).toBe(34900);
    expect(finalPreview.totals.grossCents).toBe(65750);
    expect(finalPreview.totals.allowancesCents).toBe(6000);
    expect(finalPreview.totals.deductionsCents).toBe(0);
    expect(finalPreview.totals.netCents).toBe(64300);

    // Draft delete cascades its own adjustments and never touches timesheets.
    const deleted = expectJsonContent(await deletePayRunRaw(manager, payRun.id), 200);
    expect(deleted.deleted).toBe(true);
    expect(Number(deleted.id)).toBe(Number(payRun.id));
    expect(dbCount("SELECT COUNT(*) AS count FROM pay_run_adjustments WHERE pay_run_id = ?", payRun.id)).toBe(0);
    expectJsonError(await getPayRunRaw(manager, payRun.id), 404);
    expectJsonError(await deletePayRunRaw(manager, 999_999), 404);
    for (const entryId of [tessaMon.id, owenTue.id]) {
      const row = queryOne("SELECT status, pay_run_id FROM timesheet_entries WHERE id = ?", entryId);
      expect(row?.status).toBe("approved");
      expect(row?.pay_run_id ?? null).toBeNull();
    }
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-26 / AC-27 / AC-28 / AC-33 API: finalise is atomic/idempotent, assigns sequential run numbers, freezes snapshots, locks timesheets, excludes re-runs, issues payslips/CSV/notifications and enforces own-only payslip access", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-03-19";
    const periodEnd = "2029-03-25";

    const baselineFinalised = (await listPayRuns(manager))
      .filter((run) => run.status === "finalised")
      .map((run) => Number(run.runNumber ?? 0));
    const maxRunNumber = baselineFinalised.length > 0 ? Math.max(...baselineFinalised) : 0;

    const holiday = await createHoliday(manager, { date: "2029-03-19", name: "Kestrel Day Finalise" });
    const tessaEntry = await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-03-19",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 finalise tessa holiday" },
    );
    const owenEntry = await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-03-20",
      "09:00",
      "19:00",
      { breakMinutes: 0, notes: "P4 finalise owen overtime" },
    );
    const owenPending = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-03-21",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 finalise pending excluded" },
    );
    const liamPending = await createManualEntryFor(
      manager,
      dir,
      "liam@kestrel.test",
      "2029-03-22",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 finalise liam pending only" },
    );

    // Empty draft finalise rejects 409 without consuming run numbers.
    const emptyDraft = expectJsonContent(
      await createPayRunRaw(manager, { periodStart: "2029-03-26", periodEnd: "2029-04-01" }),
      201,
    ).payRun as Record<string, any>;
    const emptyError = expectJsonError(await finalisePayRunRaw(manager, emptyDraft.id), 409);
    expect(emptyError).toMatch(/no .*entries|no employee|empty/i);
    const emptyAfter = await getPayRun(manager, emptyDraft.id);
    expect(emptyAfter.status).toBe("draft");
    expect(emptyAfter.runNumber).toBeNull();
    expect(dbCount("SELECT COUNT(*) AS count FROM payslips WHERE pay_run_id = ?", emptyDraft.id)).toBe(0);
    expectJsonContent(await deletePayRunRaw(manager, emptyDraft.id), 200);

    // Build draft with adjustments.
    const draft = expectJsonContent(
      await createPayRunRaw(manager, { periodStart, periodEnd }),
      201,
    ).payRun as Record<string, any>;
    expect(draft.periodDays).toBe(7);
    const tessaHolidayRow = employeeRow(draft, tessaId);
    expect(tessaHolidayRow.days[0].dayType).toBe("public_holiday");
    expect(tessaHolidayRow.ordinaryPayCents).toBe(60000);
    expect(tessaHolidayRow.superCents).toBe(7200);
    const owenDraftRow = employeeRow(draft, owenId);
    expect(owenDraftRow.ordinaryPayCents).toBe(26000);
    expect(owenDraftRow.overtimePayCents).toBe(9750);
    expect(owenDraftRow.superCents).toBe(3120);

    const tessaAllowance = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${draft.id}/adjustments`, {
        data: { employeeId: tessaId, type: "allowance", label: "Meal allowance", amountCents: 5000 },
      }),
      201,
    ).adjustment;
    const tessaDeduction = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${draft.id}/adjustments`, {
        data: { employeeId: tessaId, type: "deduction", label: "Union fee", amountCents: 2000 },
      }),
      201,
    ).adjustment;
    expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${draft.id}/adjustments`, {
        data: { employeeId: owenId, type: "allowance", label: "Travel", amountCents: 10000 },
      }),
      201,
    );
    const preview = await getPayRun(manager, draft.id);
    expect(preview.totals).toEqual({
      employeeCount: 2,
      ordinaryMinutes: 960,
      overtimeMinutes: 120,
      ordinaryPayCents: 86000,
      overtimePayCents: 9750,
      allowancesCents: 15000,
      deductionsCents: 2000,
      grossCents: 110750,
      taxableGrossCents: 110750,
      superCents: 10320,
      paygCents: 8765,
      netCents: 99985,
    });
    expect(employeeRow(preview, tessaId).netCents).toBe(56885);
    expect(employeeRow(preview, owenId).netCents).toBe(43100);

    // Draft export rejected 409; unknown run 404.
    expectJsonError(await exportPayRunCsvRaw(manager, draft.id), 409);
    expectJsonError(await exportPayRunCsvRaw(manager, 999_999), 404);

    // Finalise atomically.
    const finalised = expectJsonContent(await finalisePayRunRaw(manager, draft.id), 200)
      .payRun as Record<string, any>;
    expect(finalised.status).toBe("finalised");
    expect(finalised.runNumber).toBe(maxRunNumber + 1);
    expect(Number(finalised.finalisedBy)).toBe(managerId);
    expect(finalised.finalisedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(finalised.finalisedAt)))).toBe(true);
    expect(finalised.periodDays).toBe(7);
    expect(finalised.totals).toEqual(preview.totals);
    expect(finalised.employees.length).toBe(2);
    const tessaPayslipId = Number(employeeRow(finalised, tessaId).payslipId);
    const owenPayslipId = Number(employeeRow(finalised, owenId).payslipId);
    expect(tessaPayslipId).toBeGreaterThan(0);
    expect(owenPayslipId).toBeGreaterThan(0);
    expect(tessaPayslipId).not.toBe(owenPayslipId);

    // Snapshot columns and frozen lines persisted.
    const runRow = queryOne("SELECT * FROM pay_runs WHERE id = ?", draft.id);
    expect(runRow?.status).toBe("finalised");
    expect(Number(runRow?.run_number)).toBe(maxRunNumber + 1);
    expect(runRow?.settings_snapshot).toBeTruthy();
    expect(runRow?.totals_snapshot).toBeTruthy();
    const settingsSnapshot = JSON.parse(String(runRow?.settings_snapshot));
    expect(settingsSnapshot.settings?.superRateBps ?? settingsSnapshot.superRateBps).toBe(1200);
    const totalsSnapshot = JSON.parse(String(runRow?.totals_snapshot));
    expect(totalsSnapshot.grossCents ?? totalsSnapshot.totals?.grossCents).toBe(110750);
    expect(dbCount("SELECT COUNT(*) AS count FROM payslips WHERE pay_run_id = ?", draft.id)).toBe(2);
    expect(dbCount("SELECT COUNT(*) AS count FROM payslip_lines WHERE payslip_id IN (?, ?)", tessaPayslipId, owenPayslipId)).toBeGreaterThan(4);

    // Included entries locked; excluded pending entries untouched.
    for (const [entryId, runId] of [
      [tessaEntry.id, draft.id],
      [owenEntry.id, draft.id],
    ] as const) {
      const row = queryOne("SELECT status, pay_run_id FROM timesheet_entries WHERE id = ?", entryId);
      expect(row?.status).toBe("approved");
      expect(Number(row?.pay_run_id)).toBe(Number(runId));
    }
    for (const entryId of [owenPending.id, liamPending.id]) {
      const row = queryOne("SELECT status, pay_run_id FROM timesheet_entries WHERE id = ?", entryId);
      expect(row?.status).toBe("pending");
      expect(row?.pay_run_id ?? null).toBeNull();
    }

    // Issuance notifications per included employee only.
    const tessaNotes = (expectJsonContent(await tessa.get("/api/notifications"), 200)
      .notifications as Array<any>);
    const owenNotes = (expectJsonContent(await owen.get("/api/notifications"), 200)
      .notifications as Array<any>);
    const liam = await employeeClient("liam@kestrel.test");
    const liamNotes = (expectJsonContent(await liam.get("/api/notifications"), 200)
      .notifications as Array<any>);
    const tessaIssued = tessaNotes.filter(
      (n) => n.type === "payslip_issued" && Number(n.entityId) === tessaPayslipId,
    );
    const owenIssued = owenNotes.filter(
      (n) => n.type === "payslip_issued" && Number(n.entityId) === owenPayslipId,
    );
    expect(tessaIssued.length).toBe(1);
    expect(owenIssued.length).toBe(1);
    expect(tessaIssued[0].entityType).toBe("payslip");
    expect(String(tessaIssued[0].title)).toMatch(/payslip issued/i);
    expect(String(tessaIssued[0].body)).toContain(periodStart);
    expect(String(tessaIssued[0].body)).toContain(periodEnd);
    expect(tessaIssued[0].readAt).toBeNull();
    expect(owenIssued[0].entityType).toBe("payslip");
    expect(String(owenIssued[0].title)).toMatch(/payslip issued/i);
    // Cross-user isolation: Tessa never sees Owen's payslip notification and vice versa.
    expect(tessaNotes.some((n) => n.type === "payslip_issued" && Number(n.entityId) === owenPayslipId)).toBe(false);
    expect(owenNotes.some((n) => n.type === "payslip_issued" && Number(n.entityId) === tessaPayslipId)).toBe(false);
    expect(liamNotes.some((n) => n.type === "payslip_issued")).toBe(false);

    // Double submit / idempotency: second finalise 409, no duplicates.
    const noteCountBefore = dbCount("SELECT COUNT(*) AS count FROM notifications WHERE type = 'payslip_issued'");
    const doubleError = expectJsonError(await finalisePayRunRaw(manager, draft.id), 409);
    expect(doubleError).toMatch(/finalis|immutable/i);
    expect(dbCount("SELECT COUNT(*) AS count FROM payslips WHERE pay_run_id = ?", draft.id)).toBe(2);
    expect(dbCount("SELECT COUNT(*) AS count FROM notifications WHERE type = 'payslip_issued'")).toBe(noteCountBefore);
    const afterDouble = await getPayRun(manager, draft.id);
    expect(afterDouble.runNumber).toBe(maxRunNumber + 1);
    expect(employeeRow(afterDouble, tessaId).payslipId).toBe(tessaPayslipId);

    // Finalised immutability: delete/recalculate/adjustments all 409 with no state change.
    for (const res of [
      await deletePayRunRaw(manager, draft.id),
      await manager.post(`/api/payroll/pay-runs/${draft.id}/recalculate`, { data: {} }),
      await manager.post(`/api/payroll/pay-runs/${draft.id}/adjustments`, {
        data: { employeeId: owenId, type: "allowance", label: "Late", amountCents: 100 },
      }),
      await updateAdjustmentRaw(manager, draft.id, tessaAllowance.id, { amountCents: 999 }),
      await deleteAdjustmentRaw(manager, draft.id, tessaDeduction.id),
    ]) {
      const error = expectJsonError(res, 409);
      expect(error).toMatch(/finalis|immutable|locked/i);
    }
    expect(dbCount("SELECT COUNT(*) AS count FROM pay_run_adjustments WHERE pay_run_id = ?", draft.id)).toBe(2);
    expect(dbCount("SELECT COUNT(*) AS count FROM payslips WHERE pay_run_id = ?", draft.id)).toBe(2);
    const afterImmutability = await getPayRun(manager, draft.id);
    expect(afterImmutability.totals).toEqual(preview.totals);
    expect(afterImmutability.runNumber).toBe(maxRunNumber + 1);

    // Timesheet lock: linked approved entries cannot be reopened/edited (409).
    for (const entry of [tessaEntry, owenEntry]) {
      const reopenError = expectJsonError(await reopenTimesheetRaw(manager, entry.id), 409);
      expect(reopenError).toMatch(/pay run|locked|finalis/i);
      const patchError = expectJsonError(await patchTimesheetRaw(manager, entry.id, { notes: "Locked edit" }), 409);
      expect(patchError).toMatch(/pay run|locked|finalis/i);
      const row = queryOne("SELECT status, pay_run_id, notes FROM timesheet_entries WHERE id = ?", entry.id);
      expect(row?.status).toBe("approved");
      expect(Number(row?.pay_run_id)).toBe(Number(draft.id));
      expect(String(row?.notes)).not.toBe("Locked edit");
    }
    // Unlocked approved entry retains Phase 3 reopen semantics.
    const unlocked = await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-04-09",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 unlocked approved" },
    );
    const reopenUnlocked = expectJsonContent(await reopenTimesheetRaw(manager, unlocked.id), 200);
    expect(reopenUnlocked.entry.status).toBe("pending");

    // Payslip detail includes frozen days/lines/adjustments; own-only access.
    const tessaPayslip = await getPayslip(manager, tessaPayslipId);
    expect(tessaPayslip.payRunId).toBe(draft.id);
    expect(tessaPayslip.runNumber).toBe(maxRunNumber + 1);
    expect(Number(tessaPayslip.employeeId)).toBe(tessaId);
    expect(tessaPayslip.employeeName).toBe("Tessa Brooks");
    expect(tessaPayslip.email).toBe("tessa@kestrel.test");
    expect(tessaPayslip.payPeriodStart).toBe(periodStart);
    expect(tessaPayslip.payPeriodEnd).toBe(periodEnd);
    expect(tessaPayslip.periodDays).toBe(7);
    expect(tessaPayslip.hourlyRateCents).toBe(3000);
    expect(tessaPayslip.ordinaryMinutes).toBe(480);
    expect(tessaPayslip.overtimeMinutes).toBe(0);
    expect(tessaPayslip.ordinaryPayCents).toBe(60000);
    expect(tessaPayslip.overtimePayCents).toBe(0);
    expect(tessaPayslip.allowancesCents).toBe(5000);
    expect(tessaPayslip.deductionsCents).toBe(2000);
    expect(tessaPayslip.grossCents).toBe(65000);
    expect(tessaPayslip.taxableGrossCents).toBe(65000);
    expect(tessaPayslip.superCents).toBe(7200);
    expect(tessaPayslip.paygCents).toBe(6115);
    expect(tessaPayslip.netCents).toBe(56885);
    expect((tessaPayslip.days as Array<any>).map((d) => [d.workDate, d.dayType, d.minutes])).toEqual([
      ["2029-03-19", "public_holiday", 480],
    ]);
    const lineTypes = (tessaPayslip.lines as Array<any>).map((line) => line.lineType);
    for (const required of ["ordinary", "allowance", "deduction", "super", "payg"]) {
      expect(lineTypes, `payslip lines must include ${required} reference line`).toContain(required);
    }
    const lineOrders = (tessaPayslip.lines as Array<any>).map((line) => Number(line.lineOrder));
    expect(lineOrders).toEqual([...lineOrders].sort((a, b) => a - b));
    for (const line of tessaPayslip.lines as Array<any>) {
      expect(Number.isInteger(Number(line.amountCents))).toBe(true);
      expect(String(line.description).trim().length).toBeGreaterThan(0);
    }
    expect((tessaPayslip.adjustments as Array<any>).map((a) => [a.type, a.label, a.amountCents])).toEqual([
      ["allowance", "Meal allowance", 5000],
      ["deduction", "Union fee", 2000],
    ]);

    // List/detail RBAC.
    const tessaList = await listPayslips(tessa);
    expect(tessaList.length).toBeGreaterThanOrEqual(1);
    expect(tessaList.every((item) => Number(item.employeeId) === tessaId)).toBe(true);
    expect(tessaList.some((item) => Number(item.id) === tessaPayslipId)).toBe(true);
    const owenList = await listPayslips(owen);
    expect(owenList.every((item) => Number(item.employeeId) === owenId)).toBe(true);
    expect(owenList.some((item) => Number(item.id) === owenPayslipId)).toBe(true);
    expect(owenList.some((item) => Number(item.id) === tessaPayslipId)).toBe(false);
    const managerFiltered = await listPayslips(manager, { employeeId: owenId });
    expect(managerFiltered.length).toBe(1);
    expect(Number(managerFiltered[0].id)).toBe(owenPayslipId);
    expectJsonError(await tessa.get(`/api/payroll/payslips?employeeId=${owenId}`), 403);
    expectJsonError(await manager.get("/api/payroll/payslips?employeeId=not-a-number"), 400);
    expectJsonError(await manager.get("/api/payroll/payslips?employeeId=999999"), 400);
    const ownPayslip = expectJsonContent(await owen.get(`/api/payroll/payslips/${owenPayslipId}`), 200).payslip;
    expect(Number(ownPayslip.employeeId)).toBe(owenId);
    expectJsonError(await owen.get(`/api/payroll/payslips/${tessaPayslipId}`), 403);
    expectJsonError(await tessa.get(`/api/payroll/payslips/${owenPayslipId}`), 403);
    expectJsonError(await owen.get("/api/payroll/payslips/999999"), 404);
    expectJsonContent(await manager.get(`/api/payroll/payslips/${owenPayslipId}`), 200);
    expectJsonError(await owen.get(`/api/payroll/pay-runs/${draft.id}/export.csv`), 403);

    // Manager CSV export: exact stable columns, 2-decimal values, deterministic row order.
    const csvRes = await exportPayRunCsvRaw(manager, draft.id);
    const csvText = exportPayRunCsvText(csvRes);
    const expectedHeader = [
      "employee",
      "email",
      "period_start",
      "period_end",
      "ordinary_hours",
      "overtime_hours",
      "ordinary_pay",
      "overtime_pay",
      "allowances",
      "deductions",
      "gross",
      "super",
      "payg",
      "net",
    ];
    expect(csvHeaderColumns(csvText)).toEqual(expectedHeader);
    const rows = csvToRows(csvText);
    expect(rows.length).toBe(2);
    expect(rows.map((row) => row.email)).toEqual(["owen@kestrel.test", "tessa@kestrel.test"]);
    const owenPayslip = await getPayslip(manager, owenPayslipId);
    const expectRowMatchesPayslip = (row: Record<string, string>, payslip: Record<string, any>) => {
      expect(row.employee).toBe(payslip.employeeName);
      expect(row.email).toBe(payslip.email);
      expect(row.period_start).toBe(payslip.payPeriodStart);
      expect(row.period_end).toBe(payslip.payPeriodEnd);
      expect(row.ordinary_hours).toBe(minutesToHours(payslip.ordinaryMinutes));
      expect(row.overtime_hours).toBe(minutesToHours(payslip.overtimeMinutes));
      expect(row.ordinary_pay).toBe(centsToAud(payslip.ordinaryPayCents));
      expect(row.overtime_pay).toBe(centsToAud(payslip.overtimePayCents));
      expect(row.allowances).toBe(centsToAud(payslip.allowancesCents));
      expect(row.deductions).toBe(centsToAud(payslip.deductionsCents));
      expect(row.gross).toBe(centsToAud(payslip.grossCents));
      expect(row.super).toBe(centsToAud(payslip.superCents));
      expect(row.payg).toBe(centsToAud(payslip.paygCents));
      expect(row.net).toBe(centsToAud(payslip.netCents));
      for (const key of ["ordinary_pay", "overtime_pay", "allowances", "deductions", "gross", "super", "payg", "net"]) {
        expect(row[key], `${key} must have exact 2 decimals`).toMatch(/^\d+\.\d{2}$/);
      }
      expect(row.ordinary_hours).toMatch(/^\d+\.\d{2}$/);
      expect(row.overtime_hours).toMatch(/^\d+\.\d{2}$/);
    };
    expectRowMatchesPayslip(rows[0], owenPayslip);
    expectRowMatchesPayslip(rows[1], tessaPayslip);
    expect(rows[0].ordinary_pay).toBe("260.00");
    expect(rows[0].overtime_pay).toBe("97.50");
    expect(rows[0].allowances).toBe("100.00");
    expect(rows[0].gross).toBe("457.50");
    expect(rows[0].super).toBe("31.20");
    expect(rows[1].ordinary_pay).toBe("600.00");
    expect(rows[1].overtime_pay).toBe("0.00");
    expect(rows[1].allowances).toBe("50.00");
    expect(rows[1].deductions).toBe("20.00");
    expect(rows[1].gross).toBe("650.00");
    expect(rows[1].super).toBe("72.00");

    // Snapshot immutability after later settings/holiday edits.
    const frozenRun = await getPayRun(manager, draft.id);
    const frozenCsv = exportPayRunCsvText(await exportPayRunCsvRaw(manager, draft.id));
    expectJsonContent(
      await manager.patch("/api/payroll/settings", { data: { superRateBps: 1500 } }),
      200,
    );
    expectJsonContent(await deleteHolidayRaw(manager, holiday.id), 200);
    const runAfterEdits = await getPayRun(manager, draft.id);
    expect(runAfterEdits.totals).toEqual(frozenRun.totals);
    expect(employeeRow(runAfterEdits, tessaId).superCents).toBe(7200);
    expect(employeeRow(runAfterEdits, tessaId).ordinaryPayCents).toBe(60000);
    const payslipAfterEdits = await getPayslip(manager, tessaPayslipId);
    expect(payslipAfterEdits.netCents).toBe(56885);
    expect(payslipAfterEdits.superCents).toBe(7200);
    expect(exportPayRunCsvText(await exportPayRunCsvRaw(manager, draft.id))).toBe(frozenCsv);
    // Restore settings before the re-run draft.
    expectJsonContent(
      await manager.patch("/api/payroll/settings", { data: { superRateBps: 1200 } }),
      200,
    );

    // Re-running the same period excludes already-included timesheets; new entries only.
    const rerunDraft = expectJsonContent(
      await createPayRunRaw(manager, { periodStart, periodEnd }),
      201,
    ).payRun as Record<string, any>;
    expect(rerunDraft.employees.some((e: any) => Number(e.employeeId) === tessaId || Number(e.employeeId) === owenId)).toBe(false);
    expect(rerunDraft.totals.employeeCount).toBe(0);
    const tessaFriday = await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-03-23",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 rerun new tessa friday" },
    );
    const rerunPreview = expectJsonContent(
      await manager.post(`/api/payroll/pay-runs/${rerunDraft.id}/recalculate`, { data: {} }),
      200,
    ).payRun as Record<string, any>;
    expect(rerunPreview.employees.length).toBe(1);
    const rerunTessa = employeeRow(rerunPreview, tessaId);
    expect(rerunTessa.timesheetEntryIds).toEqual([Number(tessaFriday.id)]);
    expect(rerunTessa.timesheetEntryIds).not.toContain(Number(tessaEntry.id));
    expect(rerunTessa.ordinaryPayCents).toBe(24000);
    expect(rerunTessa.superCents).toBe(2880);
    const rerunFinal = expectJsonContent(await finalisePayRunRaw(manager, rerunDraft.id), 200)
      .payRun as Record<string, any>;
    expect(rerunFinal.runNumber).toBe(maxRunNumber + 2);
    expect(rerunFinal.employees.length).toBe(1);
    const rerunPayslipId = Number(employeeRow(rerunFinal, tessaId).payslipId);
    expect(rerunPayslipId).not.toBe(tessaPayslipId);
    // Old run/payslip/entry-link unchanged; new entry linked to new run.
    expect(Number(queryOne("SELECT pay_run_id FROM timesheet_entries WHERE id = ?", tessaEntry.id)?.pay_run_id)).toBe(draft.id);
    expect(Number(queryOne("SELECT pay_run_id FROM timesheet_entries WHERE id = ?", tessaFriday.id)?.pay_run_id)).toBe(rerunDraft.id);
    const oldPayslipStill = await getPayslip(manager, tessaPayslipId);
    expect(oldPayslipStill.runNumber).toBe(maxRunNumber + 1);
    expect(oldPayslipStill.grossCents).toBe(65000);
    const tessaListAfterRerun = await listPayslips(tessa);
    expect(tessaListAfterRerun.filter((item) => Number(item.id) === rerunPayslipId).length).toBe(1);
    expect(tessaListAfterRerun.filter((item) => Number(item.employeeId) === tessaId && Number(item.payRunId) === draft.id).length).toBe(1);

    // Manager pay history lists both finalised runs with sequential run numbers, newest first.
    const history = await listPayRuns(manager);
    const runIds = history.map((run) => Number(run.id));
    expect(runIds).toContain(Number(draft.id));
    expect(runIds).toContain(Number(rerunDraft.id));
    expect(runIds.indexOf(Number(rerunDraft.id))).toBeLessThan(runIds.indexOf(Number(draft.id)));
    const historyRun1 = history.find((run) => Number(run.id) === Number(draft.id))!;
    expect(historyRun1.status).toBe("finalised");
    expect(historyRun1.runNumber).toBe(maxRunNumber + 1);
    expect(historyRun1.totals.grossCents).toBe(110750);
    expect(managerId).toBeGreaterThan(0);
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});
