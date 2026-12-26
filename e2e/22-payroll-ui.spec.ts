/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loadDirectory, managerClient } from "./support/phase2";
import {
  addAdjustment,
  cleanupPhase4,
  createApprovedEntryFor,
  createPayRunRaw,
  csvHeaderColumns,
  csvToRows,
  finalisePayRunRaw,
  getPayrollSettings,
  listPayRuns,
  snapshotPhase4,
} from "./support/phase4";
import { expectJsonContent } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-24..AC-28 / AC-35 UI: manager /payroll settings/holidays, draft builder
// preview spot-checks, adjustment dialogs, recalculate, finalise/lock/
// immutability, payslip view, CSV download, employee own payslips,
// notifications, RBAC, desktop 1280px + mobile 390px accessible flows.

async function expectDialogFits(dialog: Locator, viewportWidth: number, label: string) {
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label}: dialog must render a bounding box`).toBeTruthy();
  expect(box!.x, `${label}: left edge inside viewport`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${label}: right edge inside viewport`).toBeLessThanOrEqual(
    viewportWidth + 1,
  );
}

async function expectHiddenOrDisabled(locator: Locator, label: string) {
  const count = await locator.count();
  for (let i = 0; i < count; i += 1) {
    const item = locator.nth(i);
    if (await item.isVisible()) {
      await expect(item, `${label} must be hidden or disabled on a finalised run`).toBeDisabled();
    }
  }
}

async function expectTouchTarget(locator: Locator, label: string) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label}: control must render a bounding box`).toBeTruthy();
  expect(box!.height, `${label}: mobile touch target must be >= 40px`).toBeGreaterThanOrEqual(40);
}

test("AC-25..AC-28 / AC-35 UI desktop 1280px: manager builds draft preview, adds/edits/removes adjustment, recalculates, finalises, locks immutably, views payslip and downloads exact CSV", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-04-02";
    const periodEnd = "2029-04-08";
    await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-04-02",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 UI desktop tessa" },
    );
    await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-04-03",
      "09:00",
      "19:00",
      { breakMinutes: 0, notes: "P4 UI desktop owen" },
    );
    const baselineMaxRun = (await listPayRuns(manager))
      .filter((run) => run.status === "finalised")
      .reduce((max, run) => Math.max(max, Number(run.runNumber ?? 0)), 0);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/payroll");
    await expect(page.locator("h1").first()).toContainText(/payroll/i);
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop manager payroll");

    // Builder invalid range shows role=alert and creates nothing.
    const builder = page.locator('[data-testid="pay-run-builder"]');
    await expect(builder).toBeVisible();
    const periodStartInput = builder.getByLabel(/^period start$/i);
    const periodEndInput = builder.getByLabel(/^period end$/i);
    await periodStartInput.fill(periodEnd);
    await periodEndInput.fill(periodStart);
    await builder.getByRole("button", { name: /^create draft$/i }).click();
    const runError = page.locator('[data-testid="pay-run-error"]');
    await expect(runError).toBeVisible();
    await expect(runError).toHaveAttribute("role", "alert");

    // Create an empty throwaway draft, see the empty preview state, and delete it via UI.
    await periodStartInput.fill("2029-04-09");
    await periodEndInput.fill("2029-04-15");
    const [tempCreateRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/payroll/pay-runs") &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      builder.getByRole("button", { name: /^create draft$/i }).click(),
    ]);
    const tempRunId = Number((await tempCreateRes.json()).payRun.id);
    const tempDetail = page.locator(`[data-testid="pay-run-detail"][data-pay-run-id="${tempRunId}"]`);
    await expect(tempDetail).toBeVisible();
    await expect(tempDetail.locator('[data-testid="pay-run-empty-preview"]')).toContainText(
      /no approved|no timesheet|no entries/i,
    );
    const [tempDeleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${tempRunId}`) &&
          res.request().method() === "DELETE" &&
          res.status() === 200,
      ),
      tempDetail.getByRole("button", { name: /^delete draft$/i }).click(),
    ]);
    expect(tempDeleteRes.status()).toBe(200);
    await expect(tempDetail).toHaveCount(0);
    await expect(
      page.locator(`[data-testid="pay-run-history"] [data-testid="pay-run-row"][data-pay-run-id="${tempRunId}"]`),
    ).toHaveCount(0);

    // Create valid draft preview.
    await periodStartInput.fill(periodStart);
    await periodEndInput.fill(periodEnd);
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/payroll/pay-runs") &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      builder.getByRole("button", { name: /^create draft$/i }).click(),
    ]);
    const createdBody = await createRes.json();
    const runId = Number(createdBody.payRun.id);
    const detail = page.locator(`[data-testid="pay-run-detail"][data-pay-run-id="${runId}"]`);
    await expect(detail).toBeVisible();
    await expect(detail).toHaveAttribute("data-status", "draft");

    const tessaCard = detail.locator(
      `[data-testid="pay-run-employee"][data-employee-id="${tessaId}"]`,
    );
    const owenCard = detail.locator(
      `[data-testid="pay-run-employee"][data-employee-id="${owenId}"]`,
    );
    await expect(tessaCard).toBeVisible();
    await expect(owenCard).toBeVisible();
    await expect(tessaCard).toContainText(/Tessa Brooks/);
    await expect(owenCard).toContainText(/Owen Patel/);
    await expect(tessaCard.locator('[data-testid="pay-line"][data-work-date="2029-04-02"][data-day-type="weekday"]')).toBeVisible();
    await expect(owenCard.locator('[data-testid="pay-line"][data-work-date="2029-04-03"][data-day-type="weekday"]')).toBeVisible();

    // Preview spot-check: ordinary/overtime/penalty/super/PAYG/net and totals.
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "24000");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="super"]')).toHaveAttribute("data-cents", "2880");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="payg"]')).toHaveAttribute("data-cents", "480");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="net"]')).toHaveAttribute("data-cents", "23520");
    await expect(tessaCard.locator('[data-testid="employee-hours"][data-hours-kind="ordinary"]')).toContainText(/8(\.00)?\s*h/i);
    await expect(owenCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "35750");
    await expect(owenCard.locator('[data-testid="employee-total"][data-total="super"]')).toHaveAttribute("data-cents", "3120");
    await expect(owenCard.locator('[data-testid="employee-total"][data-total="payg"]')).toHaveAttribute("data-cents", "850");
    await expect(owenCard.locator('[data-testid="employee-total"][data-total="net"]')).toHaveAttribute("data-cents", "34900");
    await expect(owenCard.locator('[data-testid="employee-hours"][data-hours-kind="ordinary"]')).toContainText(/8(\.00)?\s*h/i);
    await expect(owenCard.locator('[data-testid="employee-hours"][data-hours-kind="overtime"]')).toContainText(/2(\.00)?\s*h/i);
    const detailGross = detail.locator('[data-testid="pay-run-total"][data-total="gross"]');
    await expect(detailGross).toHaveAttribute("data-cents", "59750");
    await expect(detailGross).toContainText("$597.50");
    await expect(page.locator('[data-testid="payg-disclaimer"]')).toContainText(/estimate only/i);

    // Adjustment dialog: Escape closes and restores focus; invalid amount shows alert.
    const addAdjustmentButton = detail.getByRole("button", { name: /^add adjustment$/i });
    await addAdjustmentButton.click();
    const addAdjustmentDialog = page.getByRole("dialog", { name: /^add adjustment$/i });
    await expect(addAdjustmentDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(addAdjustmentDialog).toBeHidden();
    await expect(addAdjustmentButton).toBeFocused();

    await addAdjustmentButton.click();
    await expect(addAdjustmentDialog).toBeVisible();
    await addAdjustmentDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await addAdjustmentDialog.getByLabel(/^type$/i).selectOption({ label: "Allowance" });
    await addAdjustmentDialog.getByLabel(/^label$/i).fill("Bad amount");
    await addAdjustmentDialog.getByLabel(/^amount \(aud\)$/i).fill("0");
    await addAdjustmentDialog.getByRole("button", { name: /^save adjustment$/i }).click();
    await expect(addAdjustmentDialog.getByRole("alert")).toBeVisible();
    await expect(addAdjustmentDialog).toBeVisible();
    await addAdjustmentDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addAdjustmentDialog).toBeHidden();
    await expect(tessaCard.locator('[data-testid="adjustment-row"]')).toHaveCount(0);

    // Add valid allowance: $50.00 -> 5000 cents; preview updates after recalc.
    await addAdjustmentButton.click();
    await expect(addAdjustmentDialog).toBeVisible();
    await addAdjustmentDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await addAdjustmentDialog.getByLabel(/^type$/i).selectOption({ label: "Allowance" });
    await addAdjustmentDialog.getByLabel(/^label$/i).fill("Meal allowance");
    await addAdjustmentDialog.getByLabel(/^amount \(aud\)$/i).fill("50.00");
    const [addAdjRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments`) &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      addAdjustmentDialog.getByRole("button", { name: /^save adjustment$/i }).click(),
    ]);
    expect(addAdjRes.status()).toBe(201);
    await expect(addAdjustmentDialog).toBeHidden();
    const adjustmentRow = tessaCard.locator('[data-testid="adjustment-row"][data-type="allowance"]');
    await expect(adjustmentRow).toBeVisible();
    await expect(adjustmentRow).toContainText("Meal allowance");
    await expect(adjustmentRow).toContainText("$50.00");

    const recalculateButton = detail.getByRole("button", { name: /^recalculate$/i });
    const [recalcRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      recalculateButton.click(),
    ]);
    expect(recalcRes.status()).toBe(200);
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "29000");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="super"]')).toHaveAttribute("data-cents", "2880");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="payg"]')).toHaveAttribute("data-cents", "580");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="net"]')).toHaveAttribute("data-cents", "28420");
    await expect(detailGross).toHaveAttribute("data-cents", "64750");

    // Edit adjustment via dialog -> recalc.
    await adjustmentRow.getByRole("button", { name: /^edit$/i }).click();
    const editAdjustmentDialog = page.getByRole("dialog", { name: /^edit adjustment$/i });
    await expect(editAdjustmentDialog).toBeVisible();
    await expect(editAdjustmentDialog.getByLabel(/^label$/i)).toHaveValue("Meal allowance");
    await editAdjustmentDialog.getByLabel(/^label$/i).fill("Meal allowance edited");
    await editAdjustmentDialog.getByLabel(/^amount \(aud\)$/i).fill("60.00");
    const [editAdjRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments/`) &&
          res.request().method() === "PATCH" &&
          res.status() === 200,
      ),
      editAdjustmentDialog.getByRole("button", { name: /^save adjustment$/i }).click(),
    ]);
    expect(editAdjRes.status()).toBe(200);
    await expect(editAdjustmentDialog).toBeHidden();
    await expect(adjustmentRow).toContainText("Meal allowance edited");
    await expect(adjustmentRow).toContainText("$60.00");
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) && res.status() === 200,
      ),
      recalculateButton.click(),
    ]);
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "30000");
    await expect(detailGross).toHaveAttribute("data-cents", "65750");

    // Remove adjustment -> recalc.
    const [removeAdjRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments/`) &&
          res.request().method() === "DELETE" &&
          res.status() === 200,
      ),
      adjustmentRow.getByRole("button", { name: /^remove$/i }).click(),
    ]);
    expect(removeAdjRes.status()).toBe(200);
    await expect(tessaCard.locator('[data-testid="adjustment-row"]')).toHaveCount(0);
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) && res.status() === 200,
      ),
      recalculateButton.click(),
    ]);
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "24000");

    // Re-add final allowance $50 so the finalised CSV/payslip includes an allowance.
    await addAdjustmentButton.click();
    await expect(addAdjustmentDialog).toBeVisible();
    await addAdjustmentDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await addAdjustmentDialog.getByLabel(/^type$/i).selectOption({ label: "Allowance" });
    await addAdjustmentDialog.getByLabel(/^label$/i).fill("Meal allowance");
    await addAdjustmentDialog.getByLabel(/^amount \(aud\)$/i).fill("50.00");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments`) &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      addAdjustmentDialog.getByRole("button", { name: /^save adjustment$/i }).click(),
    ]);
    await expect(addAdjustmentDialog).toBeHidden();
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) && res.status() === 200,
      ),
      recalculateButton.click(),
    ]);
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "29000");

    // Finalise run via UI (direct action, no confirm dialog).
    const finaliseButton = detail.getByRole("button", { name: /^finalise pay run$/i });
    const [finaliseRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/finalise`) &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      finaliseButton.click(),
    ]);
    expect(finaliseRes.status()).toBe(200);
    await expect(detail).toHaveAttribute("data-status", "finalised");
    const runNumber = baselineMaxRun + 1;
    await expect(detail.locator('[data-testid="pay-run-run-number"]')).toContainText(`Run #${runNumber}`);
    await expect(detail).toContainText(/finalised/i);

    // Finalised controls hidden or disabled; payslip + CSV links present.
    for (const [name, label] of [
      ["add adjustment", "Add adjustment"],
      ["recalculate", "Recalculate"],
      ["delete draft", "Delete draft"],
      ["finalise pay run", "Finalise pay run"],
    ] as const) {
      await expectHiddenOrDisabled(detail.getByRole("button", { name: new RegExp(`^${name}$`, "i") }), label);
    }
    const tessaViewLink = tessaCard.locator('[data-testid="view-payslip-link"]');
    await expect(tessaViewLink).toBeVisible();
    const tessaHref = await tessaViewLink.getAttribute("href");
    expect(tessaHref).toMatch(/^\/payroll\/payslips\/\d+$/);
    const tessaPayslipId = Number(String(tessaHref).split("/").pop());
    const exportLink = detail.locator('[data-testid="export-csv"]');
    await expect(exportLink).toBeVisible();
    await expect(exportLink).toHaveAttribute("href", `/api/payroll/pay-runs/${runId}/export.csv`);
    await expect(exportLink).toContainText(/export csv/i);

    // CSV download via link has exact columns, 2-decimal values and frozen rows.
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      exportLink.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`^pay-run-${runNumber}\\.csv$`));
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const csvText = readFileSync(downloadPath!, "utf8");
    expect(csvHeaderColumns(csvText)).toEqual([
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
    const csvRows = csvToRows(csvText);
    expect(csvRows.length).toBe(2);
    const tessaCsv = csvRows.find((row) => row.email === "tessa@kestrel.test")!;
    const owenCsv = csvRows.find((row) => row.email === "owen@kestrel.test")!;
    expect(tessaCsv.employee).toBe("Tessa Brooks");
    expect(tessaCsv.period_start).toBe(periodStart);
    expect(tessaCsv.period_end).toBe(periodEnd);
    expect(tessaCsv.ordinary_hours).toBe("8.00");
    expect(tessaCsv.overtime_hours).toBe("0.00");
    expect(tessaCsv.ordinary_pay).toBe("240.00");
    expect(tessaCsv.allowances).toBe("50.00");
    expect(tessaCsv.deductions).toBe("0.00");
    expect(tessaCsv.gross).toBe("290.00");
    expect(tessaCsv.super).toBe("28.80");
    expect(tessaCsv.net).toBe("284.20");
    expect(owenCsv.ordinary_hours).toBe("8.00");
    expect(owenCsv.overtime_hours).toBe("2.00");
    expect(owenCsv.ordinary_pay).toBe("260.00");
    expect(owenCsv.overtime_pay).toBe("97.50");
    expect(owenCsv.gross).toBe("357.50");
    expect(owenCsv.super).toBe("31.20");

    // Snapshot immutability after settings edit: reload + history + frozen detail.
    expectJsonContent(
      await manager.patch("/api/payroll/settings", { data: { superRateBps: 1500 } }),
      200,
    );
    await page.reload();
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    const history = page.locator('[data-testid="pay-run-history"]');
    const historyRow = history.locator(
      `[data-testid="pay-run-row"][data-pay-run-id="${runId}"][data-status="finalised"]`,
    );
    await expect(historyRow).toBeVisible();
    await expect(historyRow).toContainText(`Run #${runNumber}`);
    await expect(historyRow).toContainText(/finalised/i);
    await historyRow.getByRole("button", { name: /^view$/i }).click();
    const reloadedDetail = page.locator(`[data-testid="pay-run-detail"][data-pay-run-id="${runId}"]`);
    await expect(reloadedDetail).toHaveAttribute("data-status", "finalised");
    const reloadedTessa = reloadedDetail.locator(
      `[data-testid="pay-run-employee"][data-employee-id="${tessaId}"]`,
    );
    await expect(reloadedTessa.locator('[data-testid="employee-total"][data-total="super"]')).toHaveAttribute("data-cents", "2880");
    await expect(reloadedTessa.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "29000");

    // Payslip detail view shows period, hours, rate lines, allowances, gross, super, PAYG estimate, net.
    await reloadedTessa.locator('[data-testid="view-payslip-link"]').click();
    await expect(page).toHaveURL(new RegExp(`/payroll/payslips/${tessaPayslipId}$`));
    const payslipDetail = page.locator(`[data-testid="payslip-detail"][data-payslip-id="${tessaPayslipId}"]`);
    await expect(payslipDetail).toBeVisible();
    await expect(payslipDetail.locator('[data-testid="payslip-period"]')).toContainText(periodStart);
    await expect(payslipDetail.locator('[data-testid="payslip-period"]')).toContainText(periodEnd);
    await expect(payslipDetail.locator('[data-testid="payslip-run-number"]')).toContainText(`Run #${runNumber}`);
    await expect(payslipDetail.locator('[data-testid="payslip-employee"]')).toContainText("Tessa Brooks");
    await expect(payslipDetail.locator('[data-testid="payslip-line"][data-line-type="ordinary"]').first()).toBeVisible();
    await expect(payslipDetail.locator('[data-testid="payslip-adjustment"][data-type="allowance"]')).toContainText("Meal allowance");
    for (const [field, cents, text] of [
      ["ordinaryPay", "24000", "$240.00"],
      ["overtimePay", "0", "$0.00"],
      ["allowances", "5000", "$50.00"],
      ["deductions", "0", "$0.00"],
      ["gross", "29000", "$290.00"],
      ["super", "2880", "$28.80"],
      ["payg", "580", "$5.80"],
      ["net", "28420", "$284.20"],
    ] as const) {
      const amount = payslipDetail.locator(`[data-testid="payslip-amount"][data-field="${field}"]`);
      await expect(amount).toHaveAttribute("data-cents", cents);
      await expect(amount).toContainText(text);
    }
    await expect(payslipDetail.locator('[data-testid="payslip-payg-disclaimer"]')).toContainText(/estimate only/i);
    await expect(payslipDetail.locator('[data-testid="payslip-payg-disclaimer"]')).toContainText(/not ATO/i);
    await expectNoHorizontalOverflow(page, "desktop manager payslip detail");
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-25..AC-28 / AC-35 UI mobile 390px: manager drafts, adjusts, finalises, exports and views payslip without horizontal overflow with 40px touch targets", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-04-16";
    const periodEnd = "2029-04-22";
    await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-04-16",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 UI mobile tessa" },
    );

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/payroll");
    await expect(page.locator('[data-testid="deputy-topbar"] h1')).toContainText(/^payroll$/i);
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await expect(page.locator('[data-testid="payroll-manager"]')).toHaveClass(/\bhl-dep-payroll\b/);
    await expectNoHorizontalOverflow(page, "mobile manager payroll");

    const builder = page.locator('[data-testid="pay-run-builder"]');
    const createDraftButton = builder.getByRole("button", { name: /^create draft$/i });
    await expectTouchTarget(createDraftButton, "mobile Create draft");
    await builder.getByLabel(/^period start$/i).fill(periodStart);
    await builder.getByLabel(/^period end$/i).fill(periodEnd);
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/payroll/pay-runs") &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      createDraftButton.click(),
    ]);
    const createdBody = await createRes.json();
    const runId = Number(createdBody.payRun.id);
    const detail = page.locator(`[data-testid="pay-run-detail"][data-pay-run-id="${runId}"]`);
    await expect(detail).toBeVisible();
    await expect(detail).toHaveAttribute("data-status", "draft");
    await expectNoHorizontalOverflow(page, "mobile manager draft detail");

    const addAdjustmentButton = detail.getByRole("button", { name: /^add adjustment$/i });
    await expectTouchTarget(addAdjustmentButton, "mobile Add adjustment");
    await addAdjustmentButton.click();
    const dialog = page.getByRole("dialog", { name: /^add adjustment$/i });
    await expectDialogFits(dialog, 390, "mobile add adjustment dialog");
    await expectNoHorizontalOverflow(page, "mobile add adjustment dialog open");
    await dialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await dialog.getByLabel(/^type$/i).selectOption({ label: "Allowance" });
    await dialog.getByLabel(/^label$/i).fill("Mobile allowance");
    await dialog.getByLabel(/^amount \(aud\)$/i).fill("25.00");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments`) &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      dialog.getByRole("button", { name: /^save adjustment$/i }).click(),
    ]);
    await expect(dialog).toBeHidden();
    const tessaCard = detail.locator(
      `[data-testid="pay-run-employee"][data-employee-id="${tessaId}"]`,
    );
    await expect(tessaCard.locator('[data-testid="adjustment-row"][data-type="allowance"]')).toContainText(
      "Mobile allowance",
    );
    const recalcButton = detail.getByRole("button", { name: /^recalculate$/i });
    await expectTouchTarget(recalcButton, "mobile Recalculate");
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) && res.status() === 200,
      ),
      recalcButton.click(),
    ]);
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="gross"]')).toHaveAttribute("data-cents", "26500");
    await expect(tessaCard.locator('[data-testid="employee-total"][data-total="super"]')).toHaveAttribute("data-cents", "2880");

    const finaliseButton = detail.getByRole("button", { name: /^finalise pay run$/i });
    await expectTouchTarget(finaliseButton, "mobile Finalise pay run");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/payroll/pay-runs/${runId}/finalise`) &&
          res.request().method() === "POST" &&
          res.status() === 200,
      ),
      finaliseButton.click(),
    ]);
    await expect(detail).toHaveAttribute("data-status", "finalised");
    await expect(detail.locator('[data-testid="pay-run-run-number"]')).toContainText(/Run #\d+/);
    const exportLink = detail.locator('[data-testid="export-csv"]');
    await expect(exportLink).toBeVisible();
    await expectTouchTarget(exportLink, "mobile Export CSV");
    const viewPayslipLink = tessaCard.locator('[data-testid="view-payslip-link"]');
    await expect(viewPayslipLink).toBeVisible();
    await expectTouchTarget(viewPayslipLink, "mobile View payslip");
    await expectNoHorizontalOverflow(page, "mobile manager finalised detail");

    await viewPayslipLink.click();
    await expect(page).toHaveURL(/\/payroll\/payslips\/\d+$/);
    const payslipDetail = page.locator('[data-testid="payslip-detail"]');
    await expect(payslipDetail).toBeVisible();
    await expect(payslipDetail).toHaveClass(/\bhl-dep-payslip\b/);
    await expect(payslipDetail.locator('[data-testid="payslip-amount"][data-field="gross"]')).toHaveAttribute(
      "data-cents",
      "26500",
    );
    await expect(payslipDetail.locator('[data-testid="payslip-amount"][data-field="super"]')).toHaveAttribute(
      "data-cents",
      "2880",
    );
    await expect(payslipDetail.locator('[data-testid="payslip-payg-disclaimer"]')).toContainText(
      /estimate only/i,
    );
    await expectNoHorizontalOverflow(page, "mobile payslip detail");
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-28 / AC-18 / AC-3 / AC-35 UI desktop+employee mobile: employees see only own payslips, payslip detail, estimate disclaimer and payslip_issued notification; manager can view any payslip", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const periodStart = "2029-05-07";
    const periodEnd = "2029-05-13";
    await createApprovedEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2029-05-07",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 UI employee owen" },
    );
    await createApprovedEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2029-05-08",
      "09:00",
      "17:00",
      { breakMinutes: 0, notes: "P4 UI employee tessa" },
    );
    const draft = expectJsonContent(
      await createPayRunRaw(manager, { periodStart, periodEnd }),
      201,
    ).payRun as Record<string, any>;
    await addAdjustment(manager, draft.id, {
      employeeId: owenId,
      type: "allowance",
      label: "Meal allowance",
      amountCents: 5000,
    });
    const finalised = await finalisePayRunRaw(manager, draft.id);
    const finalisedBody = expectJsonContent(finalised, 200).payRun as Record<string, any>;
    const owenPayslipId = Number(
      (finalisedBody.employees as Array<any>).find((e) => Number(e.employeeId) === owenId).payslipId,
    );
    const tessaPayslipId = Number(
      (finalisedBody.employees as Array<any>).find((e) => Number(e.employeeId) === tessaId).payslipId,
    );
    expect(owenPayslipId).toBeGreaterThan(0);
    expect(tessaPayslipId).toBeGreaterThan(0);

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.context().clearCookies();
      await page.setViewportSize(viewport);
      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);

      // Notification bell (desktop) or notifications page (mobile) shows payslip_issued.
      if (viewport.width >= 1024) {
        await page.getByRole("button", { name: /^notifications$/i }).click();
        const popover = page.getByRole("dialog", { name: /^notifications$/i });
        await expect(popover).toBeVisible();
        const item = popover.locator('[data-testid="notification-item"]').filter({ hasText: /payslip issued/i }).first();
        await expect(item).toBeVisible();
        await expect(item).toContainText(periodStart);
        await page.keyboard.press("Escape");
        await expect(popover).toBeHidden();
      } else {
        await page.getByRole("link", { name: /^notifications$/i }).click();
        await expect(page).toHaveURL(/\/notifications$/);
        const list = page.locator('[data-testid="notifications-list"]');
        await expect(list).toBeVisible();
        await expect(list).toContainText(/payslip issued/i);
        await expectNoHorizontalOverflow(page, "mobile employee notifications");
      }

      // Employee /payroll shows own payslips list only and no manager controls.
      await page.goto("/payroll");
      await expect(page.locator("h1").first()).toContainText(/payroll/i);
      await expect(page.locator('[data-testid="payroll-employee"]')).toBeVisible();
      await expect(page.locator('[data-testid="payroll-manager"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="pay-run-builder"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="payroll-settings"]')).toHaveCount(0);
      const list = page.locator('[data-testid="payslip-list"]');
      await expect(list).toBeVisible();
      const ownRow = list.locator(`[data-testid="payslip-row"][data-payslip-id="${owenPayslipId}"]`);
      await expect(ownRow).toBeVisible();
      await expect(ownRow).toContainText(/Owen Patel|2029-05-07/);
      await expect(
        list.locator(`[data-testid="payslip-row"][data-payslip-id="${tessaPayslipId}"]`),
      ).toHaveCount(0);
      await expectNoHorizontalOverflow(page, `employee payroll ${viewport.width}px`);

      const viewLink = ownRow.getByRole("link", { name: /^view payslip$/i }).or(
        ownRow.getByRole("button", { name: /^view payslip$/i }),
      );
      await expect(viewLink).toBeVisible();
      if (viewport.width === 390) {
        await expectTouchTarget(viewLink, "mobile employee View payslip");
      }
      await viewLink.click();
      await expect(page).toHaveURL(new RegExp(`/payroll/payslips/${owenPayslipId}$`));
      const payslip = page.locator(
        `[data-testid="payslip-detail"][data-payslip-id="${owenPayslipId}"]`,
      );
      await expect(payslip).toBeVisible();
      await expect(payslip.locator('[data-testid="payslip-period"]')).toContainText(periodStart);
      await expect(payslip.locator('[data-testid="payslip-period"]')).toContainText(periodEnd);
      await expect(payslip.locator('[data-testid="payslip-employee"]')).toContainText("Owen Patel");
      await expect(payslip.locator('[data-testid="payslip-run-number"]')).toContainText(/Run #\d+/);
      await expect(payslip.locator('[data-testid="payslip-hours"][data-hours-kind="ordinary"]')).toContainText(/8(\.00)?\s*h/i);
      await expect(payslip.locator('[data-testid="payslip-rate"]')).toContainText(/32\.50/);
      await expect(payslip.locator('[data-testid="payslip-line"][data-line-type="ordinary"]').first()).toBeVisible();
      await expect(payslip.locator('[data-testid="payslip-adjustment"][data-type="allowance"]')).toContainText(
        "Meal allowance",
      );
      // Owen: 8h weekday at $32.50 = $260.00 ordinary + $50.00 allowance = $310.00 gross;
      // super 12% of ordinary = $31.20; PAYG estimate $6.20; net = $303.80.
      for (const [field, cents, text] of [
        ["ordinaryPay", "26000", "$260.00"],
        ["overtimePay", "0", "$0.00"],
        ["allowances", "5000", "$50.00"],
        ["deductions", "0", "$0.00"],
        ["gross", "31000", "$310.00"],
        ["super", "3120", "$31.20"],
        ["payg", "620", "$6.20"],
        ["net", "30380", "$303.80"],
      ] as const) {
        const amount = payslip.locator(`[data-testid="payslip-amount"][data-field="${field}"]`);
        await expect(amount).toHaveAttribute("data-cents", cents);
        await expect(amount).toContainText(text);
      }
      await expect(payslip.locator('[data-testid="payslip-payg-disclaimer"]')).toContainText(/estimate only/i);
      await expect(payslip.locator('[data-testid="payslip-payg-disclaimer"]')).toContainText(/not ATO/i);
      await expectNoHorizontalOverflow(page, `employee payslip detail ${viewport.width}px`);

      // Cross-user payslip URL returns 404 without leaking Tessa's data.
      const forbiddenRes = await page.goto(`/payroll/payslips/${tessaPayslipId}`);
      expect(forbiddenRes, "other employee payslip page must return 404").not.toBeNull();
      expect(forbiddenRes!.status()).toBe(404);
      await expect(page.locator('[data-testid="payslip-detail"]')).toHaveCount(0);
      const bodyText = await page.locator("body").innerText();
      expect(bodyText).not.toContain("Tessa Brooks");
      expect(bodyText).not.toContain(periodStart);
    }

    // Manager can open any employee's payslip page.
    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    const res = await page.goto(`/payroll/payslips/${tessaPayslipId}`);
    expect(res?.status()).toBeLessThan(400);
    const managerPayslip = page.locator(
      `[data-testid="payslip-detail"][data-payslip-id="${tessaPayslipId}"]`,
    );
    await expect(managerPayslip).toBeVisible();
    await expect(managerPayslip.locator('[data-testid="payslip-employee"]')).toContainText("Tessa Brooks");
    await expect(managerPayslip.locator('[data-testid="payslip-amount"][data-field="gross"]')).toHaveAttribute(
      "data-cents",
      "24000",
    );
    await expectNoHorizontalOverflow(page, "manager viewing employee payslip");
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});
