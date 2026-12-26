/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { newClient } from "./support/http";
import { employeeClient, loadDirectory, managerClient } from "./support/phase2";
import {
  addAdjustment,
  cleanupPhase4,
  createApprovedEntryFor,
  createHolidayRaw,
  createPayRunRaw,
  deleteHolidayRaw,
  deletePayRunRaw,
  exportPayRunCsvRaw,
  exportPayRunCsvText,
  finalisePayRunRaw,
  getPayrollSettings,
  snapshotPhase4,
  updateAdjustmentRaw,
  updateHolidayRaw,
} from "./support/phase4";
import { expectJsonContent, expectJsonError, expectRedirectToLogin } from "./support/assertions";
import { expectRouteLoads, expectNoHorizontalOverflow, signIn } from "./support/ui";
import { SEED_PASSWORD } from "./support/env";

// AC-3 / AC-33 / AC-35: payroll routes/pages require authentication (redirect
// or 401 JSON), employee role is forbidden from all manager settings/holiday/
// pay-run/export mutations and reads without data changes, and payroll pages
// load for both permitted roles at desktop + mobile without overflow.

test("AC-3 / AC-33: payroll pages redirect unauthenticated users and all payroll APIs return 401 JSON", async () => {
  const anon = newClient();
  for (const route of ["/payroll", "/payroll/payslips/1"]) {
    expectRedirectToLogin(await anon.get(route));
  }
  const endpoints: Array<[string, string, unknown?]> = [
    ["GET", "/api/payroll/settings"],
    ["PATCH", "/api/payroll/settings", { superRateBps: 1200 }],
    ["GET", "/api/payroll/holidays"],
    ["POST", "/api/payroll/holidays", { date: "2029-02-14", name: "Anon" }],
    ["PATCH", "/api/payroll/holidays/1", { name: "Anon" }],
    ["DELETE", "/api/payroll/holidays/1"],
    ["GET", "/api/payroll/pay-runs"],
    ["POST", "/api/payroll/pay-runs", { periodStart: "2029-03-05", periodEnd: "2029-03-11" }],
    ["GET", "/api/payroll/pay-runs/1"],
    ["DELETE", "/api/payroll/pay-runs/1"],
    ["POST", "/api/payroll/pay-runs/1/recalculate", {}],
    [
      "POST",
      "/api/payroll/pay-runs/1/adjustments",
      { employeeId: 2, type: "allowance", label: "Anon", amountCents: 100 },
    ],
    ["PATCH", "/api/payroll/pay-runs/1/adjustments/1", { amountCents: 100 }],
    ["DELETE", "/api/payroll/pay-runs/1/adjustments/1"],
    ["POST", "/api/payroll/pay-runs/1/finalise", {}],
    ["GET", "/api/payroll/pay-runs/1/export.csv"],
    ["GET", "/api/payroll/payslips"],
    ["GET", "/api/payroll/payslips/1"],
  ];
  for (const [method, path, data] of endpoints) {
    expectJsonError(await anon.request(method, path, { data }), 401);
  }
  // Authenticated reads allowed by role.
  const manager = await managerClient();
  expectJsonContent(await manager.get("/api/payroll/settings"), 200);
  expectJsonContent(await manager.get("/api/payroll/holidays"), 200);
  expectJsonContent(await manager.get("/api/payroll/pay-runs"), 200);
  expectJsonContent(await manager.get("/api/payroll/payslips"), 200);
  const owen = await employeeClient("owen@kestrel.test");
  expectJsonContent(await owen.get("/api/payroll/settings"), 200);
  expectJsonContent(await owen.get("/api/payroll/holidays"), 200);
  expectJsonContent(await owen.get("/api/payroll/payslips"), 200);
});

test("AC-3 / AC-33: employees are forbidden from manager payroll settings/holidays/pay-run/adjustment/finalise/export routes without data changes", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-06-04";
    const periodEnd = "2029-06-10";
    await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-06-04",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 RBAC owen" },
    );
    await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-06-05",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 RBAC tessa" },
    );
    const draft = expectJsonContent(
      await createPayRunRaw(manager, { periodStart, periodEnd }),
      201,
    ).payRun as Record<string, any>;
    const adjustment = await addAdjustment(manager, draft.id, {
      employeeId: owenId,
      type: "allowance",
      label: "Meal allowance",
      amountCents: 2500,
    });
    const seededHolidays = expectJsonContent(await manager.get("/api/payroll/holidays"), 200)
      .holidays as Array<any>;
    const seededHoliday = seededHolidays.find((h) => h.date === "2026-01-01")!;

    // Employee cannot mutate settings or holidays.
    expectJsonError(
      await owen.patch("/api/payroll/settings", { data: { superRateBps: 1000 } }),
      403,
    );
    expectJsonError(
      await createHolidayRaw(owen, { date: "2029-06-06", name: "Employee holiday" }),
      403,
    );
    expectJsonError(
      await updateHolidayRaw(owen, seededHoliday.id, { name: "Hacked" }),
      403,
    );
    expectJsonError(await deleteHolidayRaw(owen, seededHoliday.id), 403);
    expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1200);
    const holidaysAfter = expectJsonContent(await manager.get("/api/payroll/holidays"), 200)
      .holidays as Array<any>;
    expect(holidaysAfter.some((h) => h.date === "2029-06-06")).toBe(false);
    expect(holidaysAfter.find((h) => Number(h.id) === Number(seededHoliday.id))?.name).toMatch(
      /new year/i,
    );

    // Employee cannot use any pay-run routes (list/detail/create/delete/recalc/adjustments/finalise/export).
    expectJsonError(await owen.get("/api/payroll/pay-runs"), 403);
    expectJsonError(await owen.get(`/api/payroll/pay-runs/${draft.id}`), 403);
    expectJsonError(
      await createPayRunRaw(owen, { periodStart: "2029-07-02", periodEnd: "2029-07-08" }),
      403,
    );
    expectJsonError(await deletePayRunRaw(owen, draft.id), 403);
    expectJsonError(
      await owen.post(`/api/payroll/pay-runs/${draft.id}/recalculate`, { data: {} }),
      403,
    );
    expectJsonError(
      await owen.post(`/api/payroll/pay-runs/${draft.id}/adjustments`, {
        data: { employeeId: owenId, type: "allowance", label: "Self", amountCents: 100 },
      }),
      403,
    );
    expectJsonError(
      await updateAdjustmentRaw(owen, draft.id, adjustment.id, { amountCents: 9999 }),
      403,
    );
    expectJsonError(
      await owen.delete(`/api/payroll/pay-runs/${draft.id}/adjustments/${adjustment.id}`),
      403,
    );
    expectJsonError(
      await finalisePayRunRaw(owen, draft.id),
      403,
    );
    expectJsonError(await exportPayRunCsvRaw(owen, draft.id), 403);

    // Draft unchanged and still only a draft with 1 adjustment.
    const draftAfter = expectJsonContent(await manager.get(`/api/payroll/pay-runs/${draft.id}`), 200)
      .payRun as Record<string, any>;
    expect(draftAfter.status).toBe("draft");
    expect(draftAfter.runNumber).toBeNull();
    expect(draftAfter.employees.length).toBe(2);
    expect(draftAfter.employees.flatMap((e: any) => e.adjustments).length).toBe(1);
    expect(
      draftAfter.employees.flatMap((e: any) => e.adjustments)[0].amountCents,
    ).toBe(2500);

    // Manager finalises; employees cannot export; cross-user payslip access denied.
    const finalised = expectJsonContent(await finalisePayRunRaw(manager, draft.id), 200)
      .payRun as Record<string, any>;
    expect(finalised.status).toBe("finalised");
    const owenPayslipId = Number(
      (finalised.employees as Array<any>).find((e) => Number(e.employeeId) === owenId).payslipId,
    );
    const tessaPayslipId = Number(
      (finalised.employees as Array<any>).find((e) => Number(e.employeeId) === tessaId).payslipId,
    );
    expectJsonError(await exportPayRunCsvRaw(owen, draft.id), 403);
    expectJsonError(await exportPayRunCsvRaw(tessa, draft.id), 403);
    const csvText = exportPayRunCsvText(await exportPayRunCsvRaw(manager, draft.id));
    expect(csvText.replace(/\r\n/g, "\n").split("\n")[0].split(",")).toEqual([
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
    ]);
    expect(csvText).toContain("owen@kestrel.test");
    expect(csvText).toContain("tessa@kestrel.test");
    expectJsonError(await owen.get(`/api/payroll/payslips/${tessaPayslipId}`), 403);
    expectJsonError(await tessa.get(`/api/payroll/payslips/${owenPayslipId}`), 403);
    expectJsonError(await owen.get("/api/payroll/payslips?employeeId=999999"), 403);
    expectJsonContent(await manager.get(`/api/payroll/payslips/${owenPayslipId}`), 200);
    expectJsonContent(await owen.get(`/api/payroll/payslips/${owenPayslipId}`), 200);
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-24..AC-28 / AC-35: /payroll page loads for manager and employee at 1280px and 390px without horizontal overflow", async ({
  page,
}) => {
  for (const [email, role] of [
    ["maya@kestrel.test", "manager"],
    ["owen@kestrel.test", "employee"],
  ] as const) {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.context().clearCookies();
      await page.setViewportSize(viewport);
      await signIn(page, email, SEED_PASSWORD);
      await expectRouteLoads(page, "/payroll");
      await expect(page.locator("h1").first()).toContainText(/payroll/i);
      const containerId = role === "manager" ? "payroll-manager" : "payroll-employee";
      await expect(
        page.locator(`[data-testid="${containerId}"]`),
        `${role} /payroll must render [data-testid="${containerId}"] at ${viewport.width}px`,
      ).toBeVisible();
      if (role === "manager" && viewport.width < 768) {
        await expect(page.locator('[data-testid="payroll-manager"]')).toHaveClass(/\bhl-dep-payroll\b/);
      }
      await expectNoHorizontalOverflow(page, `${role} payroll at ${viewport.width}px`);
      // The employee never sees manager controls.
      if (role === "employee") {
        await expect(page.locator('[data-testid="payroll-manager"]')).toHaveCount(0);
        await expect(page.locator('[data-testid="pay-run-builder"]')).toHaveCount(0);
        await expect(page.locator('[data-testid="payroll-settings"]')).toHaveCount(0);
        await expect(page.locator('[data-testid="public-holidays"]')).toHaveCount(0);
      }
    }
  }
});
