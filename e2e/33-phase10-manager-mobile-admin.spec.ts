/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Dialog, type Locator, type Page } from "@playwright/test";
import { execSql } from "./support/db";
import { expectJsonContent } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { loginClient, newClient } from "./support/http";
import {
  addDays,
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  gotoWithQuery,
  loadDirectory,
  managerClient,
  weekStartOf,
} from "./support/phase2";
import {
  addAdjustment,
  cleanupPhase4,
  createApprovedEntryFor,
  createPayRunRaw,
  finalisePayRunRaw,
  getPayrollSettings,
  snapshotPhase4,
} from "./support/phase4";
import {
  cleanupPhase5,
  insertNotificationFixture,
  snapshotPhase5,
} from "./support/phase5";
import { expectNoHorizontalOverflow, mobileNav, signIn } from "./support/ui";

// AC-45 / AC-46: remaining manager mobile routes in Deputy style at 390x844 —
// Payroll, Payslip detail, Staff, Settings, Leave review, Availability,
// Calendar, Notifications, Profile, Upcoming and Available — preserving
// manager functionality, accessible names/test hooks and RBAC, with desktop
// manager regression at 1280x800 and employee mobile/desktop regression.

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };
const DEP_CARD = "rgb(255, 255, 255)";
const DEP_LINE = "rgb(237, 237, 237)";
const DEP_ACCENTS = ["rgb(56, 28, 176)", "rgb(96, 72, 192)"];
const DEP_ACCENT_SOFTS = ["rgb(236, 228, 255)", "rgb(236, 232, 248)"];

async function expectTouchTarget(locator: Locator, label: string, min = 40): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} must render`).not.toBeNull();
  expect(box!.width, `${label} touch target width must be >= ${min}px`).toBeGreaterThanOrEqual(min);
  expect(box!.height, `${label} touch target height must be >= ${min}px`).toBeGreaterThanOrEqual(min);
}

async function expectDeputyCard(locator: Locator, label: string): Promise<void> {
  await expect(locator, `${label}: Deputy card must be visible`).toBeVisible();
  const styles = await locator.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      background: style.backgroundColor,
      border: style.borderTopColor,
      radius: Number.parseFloat(style.borderTopLeftRadius),
    };
  });
  expect(styles.background, `${label}: Deputy card surface must be white`).toBe(DEP_CARD);
  expect(styles.radius, `${label}: Deputy card radius must be >= 16px`).toBeGreaterThanOrEqual(16);
  expect(styles.border, `${label}: Deputy card border must use --dep-line`).toBe(DEP_LINE);
}

async function expectDeputyPill(locator: Locator, label: string, text?: RegExp): Promise<void> {
  await expect(locator, `${label}: Deputy pill must be visible`).toBeVisible();
  await expect(locator, `${label}: must carry dep-status-pill`).toHaveClass(/\bdep-status-pill\b/);
  if (text) await expect(locator, `${label}: visible status text`).toContainText(text);
}

async function expectDeputyTopbar(
  page: Page,
  title: RegExp,
  opts: { back?: boolean; backHref?: string } = {},
): Promise<Locator> {
  await expect(page.locator(".hl-app-header"), "legacy header must not render on manager mobile").toHaveCount(0);
  await expect(page.locator(".hl-desktop-nav"), "legacy desktop nav must not render on manager mobile").toHaveCount(0);
  const topbar = page.locator('[data-testid="deputy-topbar"]');
  await expect(topbar).toBeVisible();
  const h1 = topbar.locator("h1");
  await expect(h1).toBeVisible();
  await expect(h1).toContainText(title);
  await expect(topbar.getByRole("link", { name: /^notifications$/i })).toBeVisible();
  await expectTouchTarget(topbar.getByRole("button", { name: /^account menu$/i }), "Account menu avatar");
  if (opts.back !== false) {
    const back = topbar.getByRole("link", { name: /^back$/i });
    await expect(back, `topbar Back must render for ${title}`).toBeVisible();
    await expectTouchTarget(back, `topbar Back ${title}`);
    if (opts.backHref) await expect(back).toHaveAttribute("href", opts.backHref);
  }
  return topbar;
}

async function expectDialogFits(dialog: Locator, label: string): Promise<void> {
  await expect(dialog, `${label}: dialog must be visible`).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label}: dialog must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label}: dialog must not overflow left`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${label}: dialog must fit within 390px`).toBeLessThanOrEqual(391);
  expect(box!.y, `${label}: dialog must not overflow top`).toBeGreaterThanOrEqual(-1);
}

async function expectStatusMessage(page: Page, pattern: RegExp): Promise<void> {
  const status = page.getByRole("status").filter({ hasText: pattern }).first();
  await expect(status, `visible role=status message matching ${pattern}`).toBeVisible();
}

async function expectAlertMessage(page: Page, pattern: RegExp): Promise<void> {
  const alert = page.getByRole("alert").filter({ hasText: pattern }).first();
  await expect(alert, `visible role=alert message matching ${pattern}`).toBeVisible();
}

async function clickAndAcceptConfirm(
  page: Page,
  action: () => Promise<void>,
  dialogText: RegExp,
): Promise<void> {
  const handler = (dialog: Dialog) => {
    void dialog.accept();
  };
  page.on("dialog", handler);
  const customDialog = page.getByRole("dialog").filter({ hasText: dialogText }).first();
  try {
    await action();
    await expect(customDialog).toBeVisible({ timeout: 400 }).catch(() => undefined);
    if (await customDialog.isVisible().catch(() => false)) {
      const confirm = customDialog.getByRole("button", { name: /^(confirm|deactivate|delete|yes|ok)$/i }).first();
      if (await confirm.count()) await confirm.click();
    }
  } finally {
    page.off("dialog", handler);
  }
}

async function restoreAvailability(
  client: Awaited<ReturnType<typeof managerClient>>,
  baseline: Record<string, any>,
  managerId: number,
): Promise<void> {
  const weekly = ((baseline.weekly ?? []) as Array<Record<string, any>>).map((entry) => ({
    weekday: entry.weekday,
    available: Boolean(entry.available),
    startTime: entry.available ? entry.startTime ?? null : null,
    endTime: entry.available ? entry.endTime ?? null : null,
  }));
  if (weekly.length === 7) {
    await client.put("/api/availability/weekly", { data: { weekly } });
  }
  const current = expectJsonContent(
    await client.get(`/api/availability?employeeId=${managerId}`),
    200,
  ).dateBlocks as Array<Record<string, any>>;
  const keep = new Set(((baseline.dateBlocks ?? []) as Array<Record<string, any>>).map((block) => String(block.date)));
  for (const block of current) {
    if (!keep.has(String(block.date))) {
      await client.delete(`/api/availability/date-blocks/${block.id}`);
    }
  }
}

async function createFinalisedPayslip(
  manager: Awaited<ReturnType<typeof managerClient>>,
  dir: Awaited<ReturnType<typeof loadDirectory>>,
  periodStart: string,
): Promise<{ payslipId: number; periodStart: string; periodEnd: string }> {
  const periodEnd = addDays(periodStart, 6);
  await createApprovedEntryFor(manager, dir, "tessa@kestrel.test", periodStart, "09:00", "17:00", {
    breakMinutes: 0,
    notes: "AC45 payslip fixture",
  });
  const draft = expectJsonContent(await createPayRunRaw(manager, { periodStart, periodEnd }), 201)
    .payRun as Record<string, any>;
  const finalised = expectJsonContent(await finalisePayRunRaw(manager, draft.id), 200)
    .payRun as Record<string, any>;
  const tessaId = dir.staffId("tessa@kestrel.test");
  const employee = (finalised.employees as Array<Record<string, any>>).find(
    (entry) => Number(entry.employeeId) === tessaId,
  );
  expect(employee, "finalised pay run must include Tessa's payslip").toBeTruthy();
  return { payslipId: Number(employee!.payslipId), periodStart, periodEnd };
}

function deleteStaffFixture(id: number): void {
  try {
    execSql("DELETE FROM sessions WHERE user_id = ?", id);
  } catch {
    // best-effort cleanup
  }
  try {
    execSql("DELETE FROM employee_profiles WHERE user_id = ?", id);
  } catch {
    // best-effort cleanup
  }
  try {
    execSql("DELETE FROM users WHERE id = ?", id);
  } catch {
    // best-effort cleanup
  }
}

test.describe("Phase 10 manager mobile admin routes in Deputy style", () => {
  test.use({ viewport: MOBILE });

  test("AC-45: manager mobile Payroll Deputy workspace — settings, holidays, draft, adjustment, recalculate, finalise, CSV and payslip", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase4();
    const baseline = await getPayrollSettings(manager);
    const periodStart = weekStartOf("2030-04-15");
    const periodEnd = addDays(periodStart, 6);
    try {
      await createApprovedEntryFor(manager, dir, "tessa@kestrel.test", periodStart, "09:00", "17:00", {
        breakMinutes: 0,
        notes: "AC45 mobile payroll entry",
      });
      const tessaId = dir.staffId("tessa@kestrel.test");
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/payroll");
      await expectDeputyTopbar(page, /^payroll$/i);
      await expectNoHorizontalOverflow(page, "manager mobile payroll");

      const payrollRoot = page.locator('[data-testid="payroll-manager"]');
      await expect(payrollRoot).toBeVisible();
      await expect(payrollRoot).toHaveClass(/\bhl-dep-payroll\b/);
      for (const id of ["payroll-settings", "payg-rules", "public-holidays", "pay-run-builder"]) {
        await expectDeputyCard(page.locator(`[data-testid="${id}"]`), `payroll section ${id}`);
      }

      // Settings validation alert, successful save status and persistence.
      const settings = page.locator('[data-testid="payroll-settings"]');
      await settings.getByLabel(/^superannuation rate \(%\)$/i).fill("150");
      await settings.getByRole("button", { name: /^save payroll settings$/i }).click();
      const settingsError = page.locator('[data-testid="payroll-settings-error"]');
      await expect(settingsError).toBeVisible();
      await expect(settingsError).toHaveAttribute("role", "alert");
      expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1200);

      await settings.getByLabel(/^superannuation rate \(%\)$/i).fill("11.5");
      const saveSettings = settings.getByRole("button", { name: /^save payroll settings$/i });
      await expectTouchTarget(saveSettings, "Save payroll settings");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/payroll/settings") &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        saveSettings.click(),
      ]);
      await expectStatusMessage(page, /payroll settings saved/i);
      expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1150);

      // Public holidays: Deputy row, add/edit/remove with dialog fit.
      const holidays = page.locator('[data-testid="public-holidays"]');
      const seededHoliday = holidays.locator('[data-testid="holiday-row"]').first();
      await expectDeputyCard(seededHoliday, "seeded public holiday row");
      const addHoliday = holidays.getByRole("button", { name: /^add public holiday$/i });
      await expectTouchTarget(addHoliday, "Add public holiday");
      await addHoliday.click();
      const addHolidayDialog = page.getByRole("dialog", { name: /^add public holiday$/i });
      await expectDialogFits(addHolidayDialog, "add public holiday dialog");
      await addHolidayDialog.getByLabel(/^date$/i).fill("2030-06-10");
      await addHolidayDialog.getByLabel(/^name$/i).fill("AC45 Mobile Holiday");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().endsWith("/api/payroll/holidays") &&
            res.request().method() === "POST" &&
            res.status() === 201,
        ),
        addHolidayDialog.getByRole("button", { name: /^save holiday$/i }).click(),
      ]);
      await expect(addHolidayDialog).toBeHidden();
      const holidayRow = holidays.locator(
        '[data-testid="holiday-row"][data-holiday-date="2030-06-10"]',
      );
      await expect(holidayRow).toBeVisible();
      await expect(holidayRow).toContainText("AC45 Mobile Holiday");
      await expectDeputyCard(holidayRow, "created public holiday row");
      await expectTouchTarget(holidayRow.getByRole("button", { name: /^remove$/i }), "Remove holiday");

      await holidayRow.getByRole("button", { name: /^edit$/i }).click();
      const editHolidayDialog = page.getByRole("dialog", { name: /^edit public holiday$/i });
      await expectDialogFits(editHolidayDialog, "edit public holiday dialog");
      await editHolidayDialog.getByLabel(/^name$/i).fill("AC45 Mobile Holiday Edited");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/payroll/holidays/") &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        editHolidayDialog.getByRole("button", { name: /^save holiday$/i }).click(),
      ]);
      await expect(editHolidayDialog).toBeHidden();
      await expect(holidayRow).toContainText("AC45 Mobile Holiday Edited");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/payroll/holidays/") &&
            res.request().method() === "DELETE" &&
            res.status() === 200,
        ),
        holidayRow.getByRole("button", { name: /^remove$/i }).click(),
      ]);
      await expect(holidayRow).toHaveCount(0);

      // Draft pay run, adjustment, recalculate, finalise, CSV and payslip link.
      const builder = page.locator('[data-testid="pay-run-builder"]');
      await builder.getByLabel(/^period start$/i).fill(periodStart);
      await builder.getByLabel(/^period end$/i).fill(periodEnd);
      const createDraft = builder.getByRole("button", { name: /^create draft$/i });
      await expectTouchTarget(createDraft, "Create draft");
      const [createRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().endsWith("/api/payroll/pay-runs") &&
            res.request().method() === "POST" &&
            res.status() === 201,
        ),
        createDraft.click(),
      ]);
      const runId = Number((await createRes.json()).payRun.id);
      const detail = page.locator(`[data-testid="pay-run-detail"][data-pay-run-id="${runId}"]`);
      await expect(detail).toBeVisible();
      await expect(detail).toHaveAttribute("data-status", "draft");
      await expectDeputyPill(
        detail.locator('[data-testid="pay-run-status-pill"]').first(),
        "draft detail status",
        /^draft$/i,
      );

      const runRow = page.locator(`[data-testid="pay-run-row"][data-pay-run-id="${runId}"]`);
      await expect(runRow).toBeVisible();
      await expectDeputyCard(runRow, "pay-run history row");
      await expectDeputyPill(
        runRow.locator('[data-testid="pay-run-status-pill"]'),
        "pay-run row status",
        /^draft$/i,
      );

      const addAdjustmentButton = detail.getByRole("button", { name: /^add adjustment$/i });
      await expectTouchTarget(addAdjustmentButton, "Add adjustment");
      await addAdjustmentButton.click();
      const adjustmentDialog = page.getByRole("dialog", { name: /^add adjustment$/i });
      await expectDialogFits(adjustmentDialog, "add adjustment dialog");
      await adjustmentDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
      await adjustmentDialog.getByLabel(/^type$/i).selectOption({ label: "Allowance" });
      await adjustmentDialog.getByLabel(/^label$/i).fill("AC45 mobile allowance");
      await adjustmentDialog.getByLabel(/^amount \(aud\)$/i).fill("25.00");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/payroll/pay-runs/${runId}/adjustments`) &&
            res.request().method() === "POST" &&
            res.status() === 201,
        ),
        adjustmentDialog.getByRole("button", { name: /^save adjustment$/i }).click(),
      ]);
      await expect(adjustmentDialog).toBeHidden();
      const employeeCard = detail.locator(
        `[data-testid="pay-run-employee"][data-employee-id="${tessaId}"]`,
      );
      await expect(employeeCard).toBeVisible();
      await expectDeputyCard(employeeCard, "pay-run employee card");
      const adjustmentRow = employeeCard
        .locator('[data-testid="adjustment-row"]')
        .filter({ hasText: "AC45 mobile allowance" });
      await expect(adjustmentRow).toBeVisible();
      await expectDeputyCard(adjustmentRow, "adjustment row");
      const grossTotal = employeeCard.locator('[data-testid="employee-total"][data-total="gross"]');
      await expectDeputyCard(grossTotal, "employee gross total card");

      const recalculate = detail.getByRole("button", { name: /^recalculate$/i });
      await expectTouchTarget(recalculate, "Recalculate");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/payroll/pay-runs/${runId}/recalculate`) && res.status() === 200,
        ),
        recalculate.click(),
      ]);
      await expect(grossTotal).toHaveAttribute("data-cents", "26500");
      await expect(
        employeeCard.locator('[data-testid="employee-total"][data-total="super"]'),
      ).toHaveAttribute("data-cents", "2760");

      const finalise = detail.getByRole("button", { name: /^finalise pay run$/i });
      await expectTouchTarget(finalise, "Finalise pay run");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/payroll/pay-runs/${runId}/finalise`) && res.status() === 200,
        ),
        finalise.click(),
      ]);
      await expect(detail).toHaveAttribute("data-status", "finalised");
      await expectDeputyPill(
        detail.locator('[data-testid="pay-run-status-pill"]').first(),
        "finalised detail status",
        /^finalised$/i,
      );
      await expect(detail.locator('[data-testid="pay-run-run-number"]')).toContainText(/Run #\d+/);
      await expect(runRow).toHaveAttribute("data-status", "finalised");
      await expectDeputyPill(
        runRow.locator('[data-testid="pay-run-status-pill"]'),
        "finalised row status",
        /^finalised$/i,
      );

      const exportLink = detail.locator('[data-testid="export-csv"]');
      await expect(exportLink).toBeVisible();
      await expectTouchTarget(exportLink, "Export CSV");
      await expect(exportLink).toHaveAttribute("href", `/api/payroll/pay-runs/${runId}/export.csv`);
      const [download] = await Promise.all([page.waitForEvent("download"), exportLink.click()]);
      expect(download.suggestedFilename()).toMatch(/^pay-run-\d+\.csv$/);

      const viewPayslip = employeeCard.locator('[data-testid="view-payslip-link"]');
      await expect(viewPayslip).toBeVisible();
      await expectTouchTarget(viewPayslip, "View payslip");
      await viewPayslip.click();
      await expect(page).toHaveURL(/\/payroll\/payslips\/\d+$/);
      await expect(page.locator('[data-testid="payslip-detail"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, "manager mobile payroll payslip");
      await expectNoHorizontalOverflow(page, "manager mobile payroll after actions");
    } finally {
      await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
    }
  });

  test("AC-45: manager mobile Payslip detail Deputy layout for any employee and unchanged print layout", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase4();
    const baseline = await getPayrollSettings(manager);
    const periodStart = weekStartOf("2030-05-06");
    const periodEnd = addDays(periodStart, 6);
    try {
      const tessaId = dir.staffId("tessa@kestrel.test");
      await createApprovedEntryFor(manager, dir, "tessa@kestrel.test", periodStart, "09:00", "17:00", {
        breakMinutes: 0,
        notes: "AC45 mobile payslip entry",
      });
      const draft = expectJsonContent(await createPayRunRaw(manager, { periodStart, periodEnd }), 201)
        .payRun as Record<string, any>;
      await addAdjustment(manager, draft.id, {
        employeeId: tessaId,
        type: "allowance",
        label: "Meal allowance",
        amountCents: 5000,
      });
      const finalised = expectJsonContent(await finalisePayRunRaw(manager, draft.id), 200)
        .payRun as Record<string, any>;
      const employee = (finalised.employees as Array<Record<string, any>>).find(
        (entry) => Number(entry.employeeId) === tessaId,
      );
      const payslipId = Number(employee!.payslipId);
      expect(payslipId).toBeGreaterThan(0);

      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto(`/payroll/payslips/${payslipId}`);
      await expectDeputyTopbar(page, /^payslip$/i, { back: true, backHref: "/payroll" });
      await expectNoHorizontalOverflow(page, "manager mobile payslip detail");

      const detail = page.locator(
        `[data-testid="payslip-detail"][data-payslip-id="${payslipId}"]`,
      );
      await expect(detail).toBeVisible();
      await expect(detail).toHaveClass(/\bhl-dep-payslip\b/);
      await expectDeputyCard(detail, "payslip detail card");
      const backLink = detail.getByRole("link", { name: /^back to payroll$/i });
      await expect(backLink).toHaveAttribute("href", "/payroll");
      await expectTouchTarget(backLink, "Back to payroll");

      await expect(detail.locator('[data-testid="payslip-period"]')).toContainText(periodStart);
      await expect(detail.locator('[data-testid="payslip-period"]')).toContainText(periodEnd);
      await expect(detail.locator('[data-testid="payslip-run-number"]')).toContainText(/Run #\d+/);
      await expect(detail.locator('[data-testid="payslip-employee"]')).toContainText("Tessa Brooks");
      await expect(detail.locator('[data-testid="payslip-rate"]')).toContainText("$30.00/hour");
      for (const [kind, text] of [
        ["ordinary", "Ordinary 8.00 h"],
        ["overtime", "Overtime 0.00 h"],
      ] as const) {
        const hours = detail.locator(`[data-testid="payslip-hours"][data-hours-kind="${kind}"]`);
        await expect(hours).toContainText(text);
        await expectDeputyPill(hours, `payslip ${kind} hours`);
      }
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
        const amount = detail.locator(`[data-testid="payslip-amount"][data-field="${field}"]`);
        await expect(amount).toHaveAttribute("data-cents", cents);
        await expect(amount).toContainText(text);
        await expectDeputyCard(amount, `payslip amount ${field}`);
      }
      await expectDeputyCard(
        detail.locator(".hl-payslip-meta .hl-payroll-total").first(),
        "payslip meta card",
      );
      await expect(
        detail.locator('[data-testid="payslip-line"][data-line-type="ordinary"]').first(),
      ).toBeVisible();
      await expect(
        detail.locator('[data-testid="payslip-adjustment"][data-type="allowance"]'),
      ).toContainText("Meal allowance");
      for (const heading of [/^Pay lines$/i, /^Allowances and deductions$/i, /^Daily breakdown$/i]) {
        await expect(detail.getByRole("heading", { name: heading })).toBeVisible();
      }
      const disclaimer = detail.locator('[data-testid="payslip-payg-disclaimer"]');
      await expect(disclaimer).toContainText(/estimate only/i);
      await expect(disclaimer).toContainText(/not ATO/i);

      // Desktop print layout remains unchanged (no Deputy mobile chrome in print).
      await page.setViewportSize(DESKTOP);
      await page.goto(`/payroll/payslips/${payslipId}`);
      await expect(page.locator(".hl-app-header")).toBeVisible();
      await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      await expect(page.locator(".hl-page-head h1")).toContainText(/payslip/i);
      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".hl-app-header")).toBeHidden();
      await expect(page.locator(".hl-page-head")).toBeHidden();
      await expect(page.locator(".hl-no-print").first()).toBeHidden();
      const printDetail = page.locator(
        `[data-testid="payslip-detail"][data-payslip-id="${payslipId}"]`,
      );
      await expect(printDetail).toBeVisible();
      await expect(
        printDetail.locator('[data-testid="payslip-amount"][data-field="net"]'),
      ).toContainText("$284.20");
      await page.emulateMedia({ media: "screen" });
    } finally {
      await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
    }
  });

  test("AC-45: manager mobile Staff Deputy cards, search/filter, add/edit rate conversion and deactivate/reactivate", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const email = `ac45.mobile.${suffix}@kestrel.test`;
    let createdId: number | null = null;
    let tempLocationId: number | null = null;
    const baselineLocationId = dir.locationId("Digipark Sydney");
    const soraId = dir.staffId("sora@kestrel.test");
    try {
      const tempLocation = await createTemporaryLocation(manager, "AC45 Staff Temp Location");
      tempLocationId = Number(tempLocation.id);
      const moveSora = await manager.patch(`/api/staff/${soraId}`, {
        data: { primaryLocationId: tempLocationId },
      });
      expectJsonContent(moveSora, 200);
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/staff");
      await expectDeputyTopbar(page, /^staff$/i);
      await expectNoHorizontalOverflow(page, "manager mobile staff");

      const root = page.locator('[data-testid="deputy-staff"]');
      await expect(root).toBeVisible();
      await expect
        .poll(async () =>
          root.locator("table").evaluateAll((els) =>
            els.filter((el) => {
              const rect = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
            }).length,
          ),
        )
        .toBe(0);

      const owenId = dir.staffId("owen@kestrel.test");
      const tessaId = dir.staffId("tessa@kestrel.test");
      const owenCard = root.locator(`[data-testid="staff-card"][data-staff-id="${owenId}"]`);
      await expect(owenCard).toBeVisible();
      await expectDeputyCard(owenCard, "Owen staff card");
      await expect(owenCard).toContainText("Owen Patel");
      await expect(owenCard).toContainText("owen@kestrel.test");
      await expect(owenCard).toContainText(/Employee/);
      await expect(owenCard).toContainText(/Manager\/Supervisor/);
      await expect(owenCard).toContainText(/Digipark Sydney/);
      await expect(owenCard).toContainText("A$32.50");
      await expectDeputyPill(owenCard.locator(".dep-status-pill"), "staff active pill", /^active$/i);
      await expectTouchTarget(owenCard.getByRole("button", { name: /^edit$/i }), "staff Edit");
      await expectTouchTarget(owenCard.getByRole("button", { name: /^deactivate$/i }), "staff Deactivate");

      const search = page.getByLabel(/^search staff$/i);
      await expectTouchTarget(search, "Search staff");
      await search.fill("Owen");
      await expect(owenCard).toBeVisible();
      await expect(root.locator(`[data-testid="staff-card"][data-staff-id="${tessaId}"]`)).toHaveCount(0);
      await search.fill("");
      await expect(owenCard).toBeVisible();

      const locationFilter = page.getByLabel(/^filter by location$/i);
      await locationFilter.selectOption({ label: tempLocation.name });
      await expect(
        root.locator(`[data-testid="staff-card"][data-staff-id="${soraId}"]`),
      ).toBeVisible();
      await expect(owenCard).toHaveCount(0);
      await locationFilter.selectOption("");
      await expect(owenCard).toBeVisible();
      const restoreSoraEarly = await manager.patch(`/api/staff/${soraId}`, {
        data: { primaryLocationId: baselineLocationId },
      });
      expectJsonContent(restoreSoraEarly, 200);

      const areaFilter = page.getByLabel(/^filter by area$/i);
      await areaFilter.selectOption({ label: "Retail" });
      await expect(
        root.locator(`[data-testid="staff-card"][data-staff-id="${dir.staffId("vincent@kestrel.test")}"]`),
      ).toBeVisible();
      await areaFilter.selectOption("");
      await expect(owenCard).toBeVisible();

      // Add staff form/dialog fits 390px, converts AUD rate to integer cents.
      const addStaff = page.getByRole("button", { name: /^add staff$/i });
      await expect(addStaff).toBeVisible();
      await expectTouchTarget(addStaff, "Add staff");
      await addStaff.click();
      const addDialog = page.getByRole("dialog", { name: /^add staff$/i });
      if (await addDialog.count()) await expectDialogFits(addDialog, "add staff dialog");
      await expect(page.getByRole("heading", { name: /^add staff$/i })).toBeVisible();
      await page.getByLabel(/^first name$/i).fill("AC45");
      await page.getByLabel(/^last name$/i).fill("Mobile");
      await page.getByLabel(/^preferred name$/i).fill("Ace");
      await page.getByLabel(/^email$/i).fill(email);
      await page.getByLabel(/^phone$/i).fill("0411 222 333");
      await page.getByLabel(/employment type/i).selectOption("part-time");
      await page.getByLabel(/start date/i).fill("2030-01-15");
      await page.getByLabel(/primary location/i).selectOption({ label: tempLocation.name });
      await page.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
      await page.getByLabel(/hourly rate/i).fill("31.25");
      await page.getByLabel(/annual leave/i).fill("10");
      await page.getByLabel(/sick leave/i).fill("5");
      const roleField = page.getByLabel(/^role$/i);
      if (await roleField.count()) await roleField.selectOption("employee");
      const saveStaff = page.getByRole("button", { name: /^save$/i });
      await expectTouchTarget(saveStaff, "Save staff");
      await saveStaff.click();
      await expectStatusMessage(page, /saved|added|created/i);

      const createdList = expectJsonContent(
        await manager.get(`/api/staff?q=${encodeURIComponent(email)}`),
        200,
      ).staff as Array<Record<string, any>>;
      expect(createdList).toHaveLength(1);
      createdId = Number(createdList[0].id);
      expect(Number(createdList[0].hourlyRateCents)).toBe(3125);

      await search.fill(email);
      const card = root.locator(`[data-testid="staff-card"][data-staff-id="${createdId}"]`);
      await expect(card).toBeVisible();
      await expectDeputyCard(card, "created staff card");
      await expect(card).toContainText("A$31.25");
      await expect(card).toContainText(tempLocation.name);
      await expect(card).toContainText("Guest Experience");
      await expect(card).toHaveAttribute("data-active", "true");

      // Edit staff: preferred name, phone and rate conversion update persist.
      await card.getByRole("button", { name: /^edit$/i }).click();
      const editDialog = page.getByRole("dialog", { name: /^edit staff$/i });
      if (await editDialog.count()) await expectDialogFits(editDialog, "edit staff dialog");
      await expect(page.getByRole("heading", { name: /^edit staff$/i })).toBeVisible();
      await page.getByLabel(/^preferred name$/i).fill("Ace Edited");
      await page.getByLabel(/^phone$/i).fill("0499 888 777");
      await page.getByLabel(/hourly rate/i).fill("33.50");
      await page.getByRole("button", { name: /^save$/i }).click();
      await expectStatusMessage(page, /saved|updated|created/i);
      await expect
        .poll(async () => {
          const res = await manager.get(`/api/staff/${createdId}`);
          return res.status === 200 ? expectJsonContent(res, 200).staff.hourlyRateCents : null;
        })
        .toBe(3350);
      const edited = expectJsonContent(await manager.get(`/api/staff/${createdId}`), 200).staff;
      expect(edited.preferredName).toBe("Ace Edited");
      expect(edited.phone).toBe("0499 888 777");
      await expect(card).toContainText("A$33.50");

      // Deactivate (confirm prompt), inactive status/filter and reactivate.
      await clickAndAcceptConfirm(
        page,
        () => card.getByRole("button", { name: /^deactivate$/i }).click(),
        /deactivate/i,
      );
      await expect(card).toHaveAttribute("data-active", "false");
      await expectDeputyPill(card.locator(".dep-status-pill"), "inactive staff pill", /^inactive$/i);
      await expectStatusMessage(page, /deactivat|updated|saved/i);
      await expect(card.getByRole("button", { name: /^reactivate$/i })).toBeVisible();
      await expect
        .poll(async () => {
          const res = await manager.get(`/api/staff/${createdId}`);
          return res.status === 200 ? expectJsonContent(res, 200).staff.active : null;
        })
        .toBe(false);
      const statusFilter = page.getByLabel(/^filter by status$/i);
      await statusFilter.selectOption("inactive");
      await expect(card).toBeVisible();
      await expect(owenCard).toHaveCount(0);
      await statusFilter.selectOption("");
      await search.fill(email);
      await expect(card).toBeVisible();
      await card.getByRole("button", { name: /^reactivate$/i }).click();
      await expectStatusMessage(page, /reactivat|updated|saved/i);
      await expect(card).toHaveAttribute("data-active", "true");
      await expectDeputyPill(card.locator(".dep-status-pill"), "reactivated staff pill", /^active$/i);
      await expect
        .poll(async () => {
          const res = await manager.get(`/api/staff/${createdId}`);
          return res.status === 200 ? expectJsonContent(res, 200).staff.active : null;
        })
        .toBe(true);
      await expectNoHorizontalOverflow(page, "manager mobile staff after actions");
    } finally {
      if (createdId !== null) {
        try {
          await manager.patch(`/api/staff/${createdId}`, { data: { active: false } });
        } catch {
          // best-effort cleanup
        }
        deleteStaffFixture(createdId);
      }
      await manager
        .patch(`/api/staff/${soraId}`, { data: { primaryLocationId: baselineLocationId } })
        .catch(() => null);
      await deleteLocationQuietly(manager, tempLocationId);
    }
  });

  test("AC-45: manager mobile Settings Deputy tabs, business settings, locations and areas persist at 390px", async ({
    page,
  }) => {
    const manager = await managerClient();
    const baselineSettings = expectJsonContent(await manager.get("/api/settings"), 200)
      .settings as Record<string, any>;
    const baselineAreas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
      Record<string, any>
    >;
    const guestDesk = baselineAreas.find((area) => area.name === "Guest Experience")!;
    const originalColour = String(guestDesk.colour).toLowerCase();
    const tempLocationName = `AC45 Mobile Location ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let createdLocationId: number | null = null;
    try {
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/settings");
      await expectDeputyTopbar(page, /^settings$/i);
      await expectNoHorizontalOverflow(page, "manager mobile settings");

      const root = page.locator('[data-testid="deputy-settings"]');
      await expect(root).toBeVisible();
      const tablist = page.getByRole("tablist", { name: /^settings sections$/i });
      await expect(tablist).toBeVisible();
      for (const name of ["Profile", "Business", "Locations", "Areas"]) {
        const tab = tablist.getByRole("tab", { name: new RegExp(`^${name}$`, "i") });
        await expect(tab).toBeVisible();
        await expectTouchTarget(tab, `Settings tab ${name}`);
      }
      const selectedTab = tablist.locator('[role="tab"][aria-selected="true"]');
      await expect(selectedTab).toHaveCount(1);
      const selectedStyles = await selectedTab.evaluate((el) => {
        const style = getComputedStyle(el);
        return { color: style.color, background: style.backgroundColor };
      });
      expect(DEP_ACCENTS, "selected Settings tab text uses Deputy accent").toContain(
        selectedStyles.color,
      );
      expect(DEP_ACCENT_SOFTS, "selected Settings tab surface uses Deputy accent soft").toContain(
        selectedStyles.background,
      );

      // Business settings: invalid error, valid save + status + reload persistence.
      await tablist.getByRole("tab", { name: /^business$/i }).click();
      const businessName = page.getByLabel(/^business name$/i);
      await expect(businessName).toHaveValue("Kestrel Pavilion");
      await expect(page.getByLabel(/^timezone$/i)).toBeVisible();
      await expect(page.getByLabel(/^currency$/i)).toBeVisible();
      await expect(page.getByLabel(/^week start$/i)).toBeVisible();
      await businessName.fill("");
      await page.getByRole("button", { name: /^save business settings$/i }).click();
      await expectAlertMessage(page, /business|required|empty|invalid/i);
      await businessName.fill("Kestrel Pavilion Mobile");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/settings") &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        page.getByRole("button", { name: /^save business settings$/i }).click(),
      ]);
      await expectStatusMessage(page, /business settings saved/i);
      expect(
        expectJsonContent(await manager.get("/api/settings"), 200).settings.businessName,
      ).toBe("Kestrel Pavilion Mobile");
      await page.reload();
      await expect(root).toBeVisible();
      await tablist.getByRole("tab", { name: /^business$/i }).click();
      await expect(page.getByLabel(/^business name$/i)).toHaveValue("Kestrel Pavilion Mobile");

      // Locations: card rows, Add/Edit/Delete through mobile UI.
      await tablist.getByRole("tab", { name: /^locations$/i }).click();
      const addLocation = page.getByRole("button", { name: /^add location$/i });
      await expectTouchTarget(addLocation, "Add location");
      await addLocation.click();
      const locationForm = page.getByRole("form", { name: /^location form$/i });
      await expect(locationForm).toBeVisible();
      await locationForm.getByLabel(/^name$/i).fill(tempLocationName);
      await locationForm.getByLabel(/^address$/i).fill("2 AC45 Test Ave");
      await locationForm.getByLabel(/^state$/i).fill("NSW");
      const [locationCreateRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().endsWith("/api/locations") &&
            res.request().method() === "POST" &&
            res.status() === 201,
        ),
        locationForm.getByRole("button", { name: /^save location$/i }).click(),
      ]);
      createdLocationId = Number((await locationCreateRes.json()).location.id);
      await expect(locationForm).toHaveCount(0);
      await expectStatusMessage(page, /location saved/i);
      const locationRow = page.locator("[data-location-row]").filter({ hasText: tempLocationName });
      await expect(locationRow).toBeVisible();
      await expectDeputyCard(locationRow, "location row");
      await expectTouchTarget(locationRow.getByRole("button", { name: /^edit$/i }), "Edit location");
      await expectTouchTarget(locationRow.getByRole("button", { name: /^delete$/i }), "Delete location");
      await locationRow.getByRole("button", { name: /^edit$/i }).click();
      const editLocationForm = page.getByRole("form", { name: /^location form$/i });
      await expect(editLocationForm.getByLabel(/^address$/i)).toHaveValue("2 AC45 Test Ave");
      await editLocationForm.getByLabel(/^address$/i).fill("3 AC45 Test Ave");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/locations/${createdLocationId}`) &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        editLocationForm.getByRole("button", { name: /^save location$/i }).click(),
      ]);
      await expect(editLocationForm).toHaveCount(0);
      await expectStatusMessage(page, /location saved/i);
      await expect(locationRow).toContainText("3 AC45 Test Ave");
      const deleteResponse = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/locations/${createdLocationId}`) &&
          res.request().method() === "DELETE" &&
          res.status() === 200,
      );
      await clickAndAcceptConfirm(
        page,
        () => locationRow.getByRole("button", { name: /^delete$/i }).click(),
        /delete/i,
      );
      await deleteResponse;
      await expect(locationRow).toHaveCount(0);
      createdLocationId = null;

      // Areas: card rows and colour edit persists across reload.
      await tablist.getByRole("tab", { name: /^areas$/i }).click();
      const areaRow = page.locator("[data-area-row]").filter({ hasText: "Guest Experience" }).first();
      await expect(areaRow).toBeVisible();
      await expectDeputyCard(areaRow, "area row");
      await expectTouchTarget(areaRow.getByRole("button", { name: /^edit$/i }), "Edit area");
      await expectTouchTarget(areaRow.getByRole("button", { name: /^delete$/i }), "Delete area");
      await areaRow.getByRole("button", { name: /^edit$/i }).click();
      const areaForm = page.getByRole("form", { name: /^area form$/i });
      await expect(areaForm).toBeVisible();
      await areaForm.getByLabel(/^colou?r$/i).fill("#1f77bd");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/areas/${guestDesk.id}`) &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        areaForm.getByRole("button", { name: /^save area$/i }).click(),
      ]);
      await expect(areaForm).toHaveCount(0);
      await expectStatusMessage(page, /area saved/i);
      await expect(areaRow).toContainText(/#1f77bd/i);
      await page.reload();
      await expect(root).toBeVisible();
      await tablist.getByRole("tab", { name: /^areas$/i }).click();
      await expect(
        page.locator("[data-area-row]").filter({ hasText: "Guest Experience" }).first(),
      ).toContainText(/#1f77bd/i);
      await expectNoHorizontalOverflow(page, "manager mobile settings after actions");
    } finally {
      await manager
        .patch("/api/settings", {
          data: {
            businessName: baselineSettings.businessName,
            timezone: baselineSettings.timezone,
            currency: baselineSettings.currency,
            weekStart: String(baselineSettings.weekStart).toLowerCase(),
          },
        })
        .catch(() => null);
      await manager
        .patch(`/api/areas/${guestDesk.id}`, { data: { colour: originalColour } })
        .catch(() => null);
      if (createdLocationId !== null) {
        await manager.delete(`/api/locations/${createdLocationId}`).catch(() => null);
      } else {
        const locations = expectJsonContent(await manager.get("/api/locations"), 200)
          .locations as Array<Record<string, any>>;
        const stale = locations.find((location) => location.name === tempLocationName);
        if (stale) await manager.delete(`/api/locations/${stale.id}`).catch(() => null);
      }
    }
  });

  test("AC-45: manager mobile Leave review Deputy cards, approve/decline with notes and employee sheet stays employee-only", async ({
    page,
  }) => {
    const manager = await managerClient();
    const tessa = await employeeClient("tessa@kestrel.test");
    const owen = await employeeClient("owen@kestrel.test");
    const snapshot = snapshotPhase5();
    try {
      const approveRes = await tessa.post("/api/leave", {
        data: {
          type: "annual",
          startDate: "2029-10-08",
          endDate: "2029-10-08",
          reason: "AC45 mobile leave approve",
        },
      });
      expect(approveRes.status, approveRes.text).toBe(201);
      const approvedId = Number(expectJsonContent(approveRes, 201).request.id);
      const declineRes = await owen.post("/api/leave", {
        data: {
          type: "sick",
          startDate: "2029-10-09",
          endDate: "2029-10-09",
          reason: "AC45 mobile leave decline",
        },
      });
      expect(declineRes.status, declineRes.text).toBe(201);
      const declinedId = Number(expectJsonContent(declineRes, 201).request.id);

      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/leave");
      await expectDeputyTopbar(page, /^leave$/i);
      await expectNoHorizontalOverflow(page, "manager mobile leave review");
      const review = page.locator('[data-testid="deputy-leave-review"]');
      await expect(review).toBeVisible();
      await expect(page.locator('[data-testid="deputy-leave"]')).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^new leave request$/i })).toHaveCount(0);

      const history = page.locator('[data-testid="leave-history"]');
      await expect(history).toBeVisible();
      const approvedRow = history.locator(
        `[data-testid="leave-request"][data-leave-id="${approvedId}"]`,
      );
      await expect(approvedRow).toBeVisible();
      await expectDeputyCard(approvedRow, "manager leave review row");
      await expect(approvedRow).toContainText("Tessa Brooks");
      await expect(approvedRow).toContainText(/Annual/i);
      await expect(approvedRow).toContainText("2029-10-08");
      await expect(approvedRow).toContainText("AC45 mobile leave approve");
      await expectDeputyPill(approvedRow.locator(".dep-status-pill"), "pending leave pill", /^pending$/i);
      const approveButton = approvedRow.getByRole("button", { name: /^approve$/i });
      const declineButton = approvedRow.getByRole("button", { name: /^decline$/i });
      await expectTouchTarget(approveButton, "Approve leave");
      await expectTouchTarget(declineButton, "Decline leave");
      await expectTouchTarget(approvedRow.getByLabel(/^manager note$/i), "Manager note input");
      await approvedRow.getByLabel(/^manager note$/i).fill("Approved mobile note");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/leave/${approvedId}/approve`) &&
            res.request().method() === "POST" &&
            res.status() === 200,
        ),
        approveButton.click(),
      ]);
      const approvedAfter = history.locator(
        `[data-testid="leave-request"][data-leave-id="${approvedId}"]`,
      );
      await expect(approvedAfter).toHaveAttribute("data-status", "approved");
      await expectDeputyPill(approvedAfter.locator(".dep-status-pill"), "approved leave pill", /^approved$/i);
      await expect(approvedAfter).toContainText("Approved mobile note");
      await expect(approvedAfter.getByRole("button", { name: /^approve$/i })).toHaveCount(0);

      const declinedRow = history.locator(
        `[data-testid="leave-request"][data-leave-id="${declinedId}"]`,
      );
      await expect(declinedRow).toBeVisible();
      await expectDeputyCard(declinedRow, "declined leave review row");
      await expect(declinedRow).toContainText("Owen Patel");
      await declinedRow.getByLabel(/^manager note$/i).fill("Declined mobile note");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/leave/${declinedId}/decline`) &&
            res.request().method() === "POST" &&
            res.status() === 200,
        ),
        declinedRow.getByRole("button", { name: /^decline$/i }).click(),
      ]);
      const declinedAfter = history.locator(
        `[data-testid="leave-request"][data-leave-id="${declinedId}"]`,
      );
      await expect(declinedAfter).toHaveAttribute("data-status", "declined");
      await expectDeputyPill(declinedAfter.locator(".dep-status-pill"), "declined leave pill", /^declined$/i);
      await expect(declinedAfter).toContainText("Declined mobile note");

      const allRequests = expectJsonContent(await manager.get("/api/leave"), 200)
        .requests as Array<Record<string, any>>;
      const approvedApi = allRequests.find((entry) => Number(entry.id) === approvedId);
      const declinedApi = allRequests.find((entry) => Number(entry.id) === declinedId);
      expect(approvedApi?.status).toBe("approved");
      expect(approvedApi?.managerNote).toBe("Approved mobile note");
      expect(declinedApi?.status).toBe("declined");
      expect(declinedApi?.managerNote).toBe("Declined mobile note");

      await page.reload();
      await expect(review).toBeVisible();
      await expect(
        history.locator(`[data-testid="leave-request"][data-leave-id="${approvedId}"]`),
      ).toContainText("Approved mobile note");
      await expect(
        history.locator(`[data-testid="leave-request"][data-leave-id="${declinedId}"]`),
      ).toContainText("Declined mobile note");

      // Employee self-service leave sheet remains employee-only.
      await page.context().clearCookies();
      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
      await page.goto("/leave");
      await expectDeputyTopbar(page, /^leave( request)?$/i);
      await expect(page.locator('[data-testid="deputy-leave"]')).toBeVisible();
      await expect(page.locator('[data-testid="deputy-leave-review"]')).toHaveCount(0);
      await page.getByRole("button", { name: /^new leave request$/i }).click();
      const leaveSheet = page.getByRole("dialog", { name: /^leave request$/i });
      await expect(leaveSheet).toBeVisible();
      await expect(leaveSheet.getByLabel(/^leave type$/i)).toBeVisible();
      await expect(leaveSheet.getByLabel(/^start date$/i)).toBeVisible();
      await expect(leaveSheet.getByLabel(/^end date$/i)).toBeVisible();
      await expect(leaveSheet.getByLabel(/^reason$/i)).toBeVisible();
      await expectNoHorizontalOverflow(page, "employee mobile leave after manager review");
    } finally {
      await cleanupPhase5(snapshot, { manager });
    }
  });

  test("AC-45: manager mobile Availability Deputy weekly/date blocks, topbar Add availability and employee DeputyAvailability unchanged", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const managerId = dir.staffId("maya@kestrel.test");
    const baseline = expectJsonContent(
      await manager.get(`/api/availability?employeeId=${managerId}`),
      200,
    ) as Record<string, any>;
    try {
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/availability");
      const topbar = await expectDeputyTopbar(page, /^availability$/i);
      await expectNoHorizontalOverflow(page, "manager mobile availability");

      const root = page.locator('[data-testid="deputy-manager-availability"]');
      await expect(root).toBeVisible();
      await expect(page.locator('[data-testid="deputy-availability"]')).toHaveCount(0);
      await expect(root.getByRole("heading", { name: /^Weekly availability$/i })).toBeVisible();
      await expect(root.getByRole("heading", { name: /^Unavailable dates$/i })).toBeVisible();
      const weekly = root.locator('[data-testid="weekly-availability"]');
      await expect(weekly).toBeVisible();
      for (const weekday of [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
      ]) {
        const title = `${weekday[0].toUpperCase()}${weekday.slice(1)}`;
        const row = weekly.locator(
          `[data-testid="availability-day-row"][data-weekday="${weekday}"]`,
        );
        await expect(row).toBeVisible();
        await expectDeputyCard(row, `${weekday} availability row`);
        await expect(row.getByLabel(new RegExp(`^Available on ${title}$`, "i"))).toBeVisible();
        const start = row.getByLabel(new RegExp(`^${title} start$`, "i"));
        const end = row.getByLabel(new RegExp(`^${title} end$`, "i"));
        await expect(start).toBeVisible();
        await expect(end).toBeVisible();
        await expectTouchTarget(start, `${title} start`);
        await expectTouchTarget(end, `${title} end`);
      }

      const addAvailability = topbar.getByRole("button", { name: /^add availability$/i });
      await expectTouchTarget(addAvailability, "topbar Add availability");
      await addAvailability.click();
      const addDialog = page.getByRole("dialog", { name: /^(add|new) availability$/i });
      await expect
        .poll(
          async () => {
            const focused = await page.evaluate(() => {
              const control = document.getElementById("unavailable-date");
              if (!control) return false;
              const label = document.querySelector('label[for="unavailable-date"]')?.textContent ?? "";
              if (!/^\s*Unavailable date\s*$/i.test(label)) return false;
              const rect = control.getBoundingClientRect();
              return (
                document.activeElement === control &&
                rect.width > 0 &&
                rect.height > 0 &&
                rect.top >= 0 &&
                rect.bottom <= window.innerHeight
              );
            });
            const dialogVisible = await addDialog.isVisible().catch(() => false);
            return focused || dialogVisible;
          },
          {
            message:
              "Add availability must focus the in-viewport Unavailable date control or open a labelled add-availability dialog",
            timeout: 5_000,
          },
        )
        .toBe(true);
      if (await addDialog.isVisible().catch(() => false)) {
        await expectDialogFits(addDialog, "add availability dialog");
        await page.keyboard.press("Escape");
        await expect(addDialog).toBeHidden();
      }

      const tuesdayAvailable = root.getByLabel(/^Available on Tuesday$/i);
      if (await tuesdayAvailable.isChecked()) await tuesdayAvailable.uncheck();
      const wednesdayAvailable = root.getByLabel(/^Available on Wednesday$/i);
      if (!(await wednesdayAvailable.isChecked())) await wednesdayAvailable.check();
      const wednesdayStart = root.getByLabel(/^Wednesday start$/i);
      const wednesdayEnd = root.getByLabel(/^Wednesday end$/i);
      await wednesdayStart.fill("10:00");
      await wednesdayEnd.fill("14:00");
      const saveAvailability = root.getByRole("button", { name: /^save availability$/i });
      await expectTouchTarget(saveAvailability, "Save availability");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/availability/weekly") &&
            res.request().method() === "PUT" &&
            res.status() === 200,
        ),
        saveAvailability.click(),
      ]);
      await expectStatusMessage(page, /availability saved/i);
      const saved = expectJsonContent(
        await manager.get(`/api/availability?employeeId=${managerId}`),
        200,
      );
      const tuesday = (saved.weekly as Array<Record<string, any>>).find(
        (entry) => entry.weekday === "tuesday",
      );
      const wednesday = (saved.weekly as Array<Record<string, any>>).find(
        (entry) => entry.weekday === "wednesday",
      );
      expect(tuesday?.available).toBe(false);
      expect(wednesday?.available).toBe(true);
      expect(wednesday?.startTime).toBe("10:00");
      expect(wednesday?.endTime).toBe("14:00");
      await page.reload();
      await expect(root).toBeVisible();
      await expect(root.getByLabel(/^Wednesday start$/i)).toHaveValue("10:00");
      await expect(root.getByLabel(/^Wednesday end$/i)).toHaveValue("14:00");
      await expect(root.getByLabel(/^Available on Tuesday$/i)).not.toBeChecked();

      // Date-specific unavailability add/remove in Deputy card style.
      const dateInput = root.getByLabel(/^Unavailable date$/i);
      await expectTouchTarget(dateInput, "Unavailable date input");
      await dateInput.fill("2029-01-15");
      const addDate = root.getByRole("button", { name: /^add unavailable date$/i });
      await expectTouchTarget(addDate, "Add unavailable date");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/availability/date-blocks") &&
            res.request().method() === "POST" &&
            res.status() === 201,
        ),
        addDate.click(),
      ]);
      const dateRow = root.locator('[data-testid="unavailable-date"][data-date="2029-01-15"]');
      await expect(dateRow).toBeVisible();
      await expectDeputyCard(dateRow, "unavailable date row");
      await expectDeputyPill(dateRow.locator(".dep-status-pill"), "unavailable date pill", /unavailable/i);
      const removeDate = dateRow.getByRole("button", { name: /^remove$/i });
      await expectTouchTarget(removeDate, "Remove unavailable date");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/availability/date-blocks/") &&
            res.request().method() === "DELETE" &&
            res.status() === 200,
        ),
        removeDate.click(),
      ]);
      await expect(dateRow).toHaveCount(0);
      await expectNoHorizontalOverflow(page, "manager mobile availability after actions");

      // Employee DeputyAvailability component stays employee-only.
      await page.context().clearCookies();
      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
      await page.goto("/availability");
      await expectDeputyTopbar(page, /^availability$/i);
      const employeeAvailability = page.locator('[data-testid="deputy-availability"]');
      await expect(employeeAvailability).toBeVisible();
      await expect(employeeAvailability.getByRole("heading", { name: /^One off$/i })).toBeVisible();
      await expect(employeeAvailability.getByRole("heading", { name: /^Recurring$/i })).toBeVisible();
      await expect(page.locator('[data-testid="deputy-manager-availability"]')).toHaveCount(0);
      await page.getByRole("button", { name: /^add availability$/i }).click();
      const employeeSheet = page.getByRole("dialog", { name: /^Add availability$/i });
      await expect(employeeSheet).toBeVisible();
      await expectNoHorizontalOverflow(page, "employee mobile availability");
    } finally {
      await restoreAvailability(manager, baseline, managerId);
    }
  });

  test("AC-45: manager mobile Calendar Deputy week strip/day list, cards and week navigation at 390px", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const createdShifts: Array<number | string> = [];
    const weekStart = weekStartOf("2031-04-07");
    const tuesday = addDays(weekStart, 1);
    try {
      const mondayShift = await createShift(manager, dir, "maya@kestrel.test", {
        date: weekStart,
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "AC45 manager calendar Monday",
        status: "published",
      });
      createdShifts.push(mondayShift.id);
      const tuesdayShift = await createShift(manager, dir, "maya@kestrel.test", {
        date: tuesday,
        startTime: "10:00",
        endTime: "14:00",
        breakMinutes: 0,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        notes: "AC45 manager calendar Tuesday",
        status: "published",
      });
      createdShifts.push(tuesdayShift.id);

      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await gotoWithQuery(page, "/calendar", { weekStart });
      await expectDeputyTopbar(page, /^calendar$/i);
      await expectNoHorizontalOverflow(page, "manager mobile calendar");

      const root = page.locator('[data-testid="deputy-calendar"]');
      await expect(root).toBeVisible();
      const mobile = page.locator('[data-testid="calendar-mobile"]');
      await expect(mobile).toBeVisible();
      const strip = mobile.locator('[data-testid="calendar-week-strip"]');
      await expect(strip).toBeVisible();
      const chips = strip.locator('[data-testid="calendar-day-chip"]');
      await expect(chips).toHaveCount(7);
      for (let index = 0; index < 7; index += 1) {
        await expectTouchTarget(chips.nth(index), `calendar day chip ${index + 1}`);
      }
      const mondayChip = strip.locator(
        `[data-testid="calendar-day-chip"][data-date="${weekStart}"]`,
      );
      await expect(mondayChip).toHaveAttribute("aria-pressed", "true");
      const chipStyles = await mondayChip.evaluate((el) => {
        const style = getComputedStyle(el);
        return { color: style.color, background: style.backgroundColor };
      });
      expect(DEP_ACCENTS, "selected calendar chip text uses Deputy accent").toContain(chipStyles.color);
      expect(DEP_ACCENT_SOFTS, "selected calendar chip surface uses Deputy accent soft").toContain(
        chipStyles.background,
      );
      const dayList = mobile.locator('[data-testid="calendar-day-list"]');
      await expect(dayList).toBeVisible();
      const mondayCard = dayList.locator(`[data-testid="calendar-shift"][data-shift-id="${mondayShift.id}"]`);
      await expect(mondayCard).toBeVisible();
      await expectDeputyCard(mondayCard, "manager calendar shift card");
      await expect(mondayCard).toContainText(/9:00 am\s*–\s*5:00 pm/i);
      await expect(mondayCard).toContainText(/Manager\/Supervisor/);
      await expect(mondayCard).toContainText(/Digipark Sydney/);

      const tuesdayChip = strip.locator(
        `[data-testid="calendar-day-chip"][data-date="${tuesday}"]`,
      );
      await tuesdayChip.click();
      await expect(tuesdayChip).toHaveAttribute("aria-pressed", "true");
      const tuesdayCard = dayList.locator(`[data-testid="calendar-shift"][data-shift-id="${tuesdayShift.id}"]`);
      await expect(tuesdayCard).toBeVisible();
      await expect(mondayCard).toHaveCount(0);
      await expect(tuesdayCard).toContainText(/10:00 am\s*–\s*2:00 pm/i);

      for (const name of [/^Previous week$/i, /^Next week$/i, /^Today$/i]) {
        await expectTouchTarget(page.getByRole("button", { name }), `Calendar ${name}`);
      }
      const totals = page.locator('[data-testid="calendar-totals"]');
      await expect(totals).toBeVisible();
      const nextWeek = addDays(weekStart, 7);
      await page.getByRole("button", { name: /^Next week$/i }).click();
      await expect(page).toHaveURL(new RegExp(`weekStart=${nextWeek}`));
      await expect(dayList.locator(`[data-testid="calendar-shift"][data-shift-id="${tuesdayShift.id}"]`)).toHaveCount(0);
      await page.getByRole("button", { name: /^Previous week$/i }).click();
      await expect(page).toHaveURL(new RegExp(`weekStart=${weekStart}`));
      await expect(dayList.locator(`[data-testid="calendar-shift"][data-shift-id="${mondayShift.id}"]`)).toBeVisible();
      await page.getByRole("button", { name: /^Today$/i }).click();
      await expect(page).toHaveURL(/weekStart=\d{4}-\d{2}-\d{2}/);
      await expectNoHorizontalOverflow(page, "manager mobile calendar after navigation");
    } finally {
      await cleanupShifts(manager, createdShifts);
    }
  });

  test("AC-45: manager mobile Notifications Deputy list, unread badge clears on open and error state visible", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase5();
    try {
      const managerId = dir.staffId("maya@kestrel.test");
      insertNotificationFixture(managerId, {
        title: "AC45 Manager unread notice",
        body: "Manager mobile notification card body.",
      });
      const before = expectJsonContent(await manager.get("/api/notifications"), 200)
        .notifications as Array<Record<string, any>>;
      expect(before.length).toBeGreaterThanOrEqual(1);
      expect(before.some((item) => item.title === "AC45 Manager unread notice")).toBe(true);

      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/home");
      const topbar = await expectDeputyTopbar(page, /^home$/i, { back: false });
      const badge = topbar.locator('[data-testid="notification-badge"]');
      await expect(badge, "manager mobile unread badge shows before opening notifications").toBeVisible();
      expect(Number((await badge.innerText()).trim())).toBeGreaterThanOrEqual(1);

      await topbar.getByRole("link", { name: /^notifications$/i }).click();
      await expect(page).toHaveURL(/\/notifications$/);
      await expectDeputyTopbar(page, /^notifications$/i);
      await expectNoHorizontalOverflow(page, "manager mobile notifications");

      const root = page.locator('[data-testid="deputy-notifications"]');
      await expect(root).toBeVisible();
      const list = page.locator('[data-testid="notifications-list"]');
      await expect(list).toBeVisible();
      const items = list.locator('[data-testid="notification-item"]');
      await expect(items).toHaveCount(before.length);
      const itemIds = await items.evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-notification-id")),
      );
      expect(itemIds).toEqual(before.map((item) => String(item.id)));
      const firstCard = items.first();
      await expectDeputyCard(firstCard, "notification card");
      await expect(firstCard).toContainText("AC45 Manager unread notice");
      await expect(firstCard).toContainText("Manager mobile notification card body.");
      const timestamp = firstCard.locator("time");
      await expect(timestamp).toHaveAttribute("datetime", /\S/);
      expect(Number.isFinite(Date.parse(String(await timestamp.getAttribute("datetime"))))).toBe(true);

      await expect
        .poll(async () => Number(expectJsonContent(await manager.get("/api/notifications/unread-count"), 200).unreadCount))
        .toBe(0);
      await expect(page.locator('[data-testid="notification-badge"]')).toBeHidden();
      await page.reload();
      await expect(root).toBeVisible();
      await expect(list.locator('[data-testid="notification-item"]')).toHaveCount(before.length);
      await expect(page.locator('[data-testid="notification-badge"]')).toBeHidden();

      // Clear error messaging remains visible if the list request fails.
      await page.route(/\/api\/notifications$/, (route) =>
        route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Could not load notifications." }),
        }),
      );
      await page.reload();
      await expectAlertMessage(page, /could not load notifications/i);
      await page.unroute(/\/api\/notifications$/);
      await expectNoHorizontalOverflow(page, "manager mobile notifications error state");
    } finally {
      await cleanupPhase5(snapshot, { manager });
    }
  });

  test("AC-45: manager mobile Profile Deputy edit, topbar save confirmation dialog and password validation", async ({
    page,
  }) => {
    const manager = await managerClient();
    const original = expectJsonContent(await manager.get("/api/profile"), 200).profile as Record<
      string,
      any
    >;
    const originalPreferred = String(original.preferredName ?? "");
    const originalPhone = String(original.phone ?? "");
    let passwordChanged = false;
    try {
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/profile");
      const topbar = await expectDeputyTopbar(page, /^edit profile$/i);
      await expectNoHorizontalOverflow(page, "manager mobile profile");
      const root = page.locator('[data-testid="deputy-profile"]');
      await expect(root).toBeVisible();
      for (const heading of [/^Your details$/i, /^Edit profile$/i, /^Change password$/i]) {
        await expect(root.getByRole("heading", { name: heading })).toBeVisible();
      }
      const editCard = root.locator('section[aria-labelledby="profile-edit-title"]');
      await expectDeputyCard(editCard, "profile edit card");

      const preferredName = root.getByLabel(/^preferred name$/i);
      const phone = root.getByLabel(/^phone$/i);
      await expect(preferredName).toHaveValue(originalPreferred);
      await expect(phone).toHaveValue(originalPhone);
      await expectTouchTarget(preferredName, "Preferred name input");
      await expectTouchTarget(phone, "Phone input");
      await preferredName.fill("Maya Mobile");
      await phone.fill("0411 555 777");

      const topbarSave = topbar.getByRole("button", { name: /^save profile$/i });
      await expectTouchTarget(topbarSave, "topbar Save profile");
      await topbarSave.click();
      const confirm = page.getByRole("dialog", { name: /^Edit Profile$/i });
      await expect(confirm).toBeVisible();
      await expectDialogFits(confirm, "profile confirmation dialog");
      await expect(confirm).toContainText(/your changes will apply to all businesses/i);
      for (const name of [/^CANCEL$/i, /^SAVE CHANGES$/i]) {
        await expectTouchTarget(confirm.getByRole("button", { name }), `Profile confirm ${name}`);
      }
      await confirm.getByRole("button", { name: /^CANCEL$/i }).click();
      await expect(confirm).toBeHidden();
      expect(expectJsonContent(await manager.get("/api/profile"), 200).profile.preferredName).toBe(
        originalPreferred,
      );

      await topbarSave.click();
      await expect(confirm).toBeVisible();
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/profile") &&
            res.request().method() === "PATCH" &&
            res.status() === 200,
        ),
        confirm.getByRole("button", { name: /^SAVE CHANGES$/i }).click(),
      ]);
      await expect(confirm).toBeHidden();
      await expectStatusMessage(page, /profile saved/i);
      await expect
        .poll(async () => expectJsonContent(await manager.get("/api/profile"), 200).profile.preferredName)
        .toBe("Maya Mobile");
      await page.reload();
      await expect(root).toBeVisible();
      await expect(page.getByLabel(/^preferred name$/i)).toHaveValue("Maya Mobile");
      await expect(page.getByLabel(/^phone$/i)).toHaveValue("0411 555 777");
      await expectNoHorizontalOverflow(page, "manager mobile profile after profile changes");

      const currentPassword = page.getByLabel(/^current password$/i);
      const newPassword = page.getByLabel(/^new password$/i);
      await currentPassword.fill("wrong-password");
      await newPassword.fill("newpass1234");
      await page.getByRole("button", { name: /^change password$/i }).click();
      const passwordConfirm = page.getByRole("dialog", { name: /^change password$/i });
      await expect(passwordConfirm).toBeVisible();
      await expectDialogFits(passwordConfirm, "change password confirmation dialog");
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/profile/password") &&
            res.request().method() === "POST" &&
            res.status() === 400,
        ),
        passwordConfirm.getByRole("button", { name: /^confirm$/i }).click(),
      ]);
      await expectAlertMessage(page, /incorrect/i);
      expect((await newClient().login("maya@kestrel.test", "newpass1234")).status).toBe(401);
      await currentPassword.fill(SEED_PASSWORD);
      await newPassword.fill("newpass1234");
      await page.getByRole("button", { name: /^change password$/i }).click();
      await expect(passwordConfirm).toBeVisible();
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/profile/password") &&
            res.request().method() === "POST" &&
            res.status() === 200,
        ),
        passwordConfirm.getByRole("button", { name: /^confirm$/i }).click(),
      ]);
      passwordChanged = true;
      await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
      const cookiesAfterChange = await page.context().cookies();
      expect(
        cookiesAfterChange.some(
          (cookie) => cookie.name === "harbourline_session" && cookie.value !== "",
        ),
      ).toBe(false);
      expect((await newClient().login("maya@kestrel.test", SEED_PASSWORD)).status).toBe(401);
      const newLogin = await loginClient("maya@kestrel.test", "newpass1234");
      expect(newLogin.cookie("harbourline_session")).toBeTruthy();
    } finally {
      if (passwordChanged) {
        try {
          const client = await loginClient("maya@kestrel.test", "newpass1234");
          await client.post("/api/profile/password", {
            data: { currentPassword: "newpass1234", newPassword: SEED_PASSWORD },
          });
        } catch {
          // best-effort password restore
        }
      }
      try {
        const client = await loginClient("maya@kestrel.test", SEED_PASSWORD);
        await client.patch("/api/profile", {
          data: { preferredName: originalPreferred, phone: originalPhone },
        });
      } catch {
        // best-effort profile restore
      }
    }
  });

  test("AC-45: manager mobile Upcoming and Available subpages are Deputy-styled with topbar title and back navigation", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const createdShifts: Array<number | string> = [];
    const upcomingDate = weekStartOf("2031-05-05");
    const availableDate = addDays(upcomingDate, 2);
    try {
      const ownShift = await createShift(manager, dir, "maya@kestrel.test", {
        date: upcomingDate,
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Manager/Supervisor"),
        notes: "AC45 upcoming shift",
        status: "published",
      });
      createdShifts.push(ownShift.id);
      const openShift = await createShift(manager, dir, null, {
        date: availableDate,
        startTime: "12:00",
        endTime: "16:00",
        breakMinutes: 0,
        locationId: dir.locationId("Digipark Sydney"),
        areaId: dir.areaId("Guest Experience"),
        notes: "AC45 available shift",
        status: "published",
      });
      createdShifts.push(openShift.id);

      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
      await page.goto("/upcoming");
      await expectDeputyTopbar(page, /^upcoming shifts$/i);
      await expectNoHorizontalOverflow(page, "manager mobile upcoming");
      const upcomingRoot = page.locator('[data-testid="deputy-upcoming"]');
      await expect(upcomingRoot).toBeVisible();
      await expect(upcomingRoot.locator(".dep-week-card").first()).toBeVisible();
      const upcomingRow = upcomingRoot.locator(
        `[data-testid="upcoming-shift-row"][data-shift-id="${ownShift.id}"]`,
      );
      await expect(upcomingRow).toBeVisible();
      await expect(upcomingRow).toHaveAttribute("href", `/shifts/${ownShift.id}`);
      await expect(upcomingRow).toContainText(/9:00 am\s*–\s*5:00 pm/i);
      await expect(upcomingRow).toContainText(/Manager\/Supervisor/);
      await expect(upcomingRow).toContainText(/Digipark Sydney/);
      await expectTouchTarget(upcomingRow, "upcoming shift row");

      await page.goto("/available");
      await expectDeputyTopbar(page, /^available shifts$/i);
      await expectNoHorizontalOverflow(page, "manager mobile available");
      const availableRoot = page.locator('[data-testid="deputy-available"]');
      await expect(availableRoot).toBeVisible();
      const openCard = availableRoot.locator(
        `[data-testid="available-shift"][data-shift-id="${openShift.id}"]`,
      );
      await expect(openCard).toBeVisible();
      await expect(openCard).toHaveAttribute("href", `/shifts/${openShift.id}`);
      await expect(openCard).toContainText(/12:00 pm\s*–\s*4:00 pm/i);
      await expect(openCard).toContainText(/Guest Experience/);
      await expect(openCard).toContainText(/Digipark Sydney/);
      await expectDeputyPill(openCard.locator(".dep-status-pill"), "available shift pill", /available/i);
      await expectTouchTarget(openCard, "available shift card");
    } finally {
      await cleanupShifts(manager, createdShifts);
    }
  });

  test("AC-46: desktop manager pages for AC-45 routes remain legacy 1280x800 without Deputy mobile chrome", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const snapshot = snapshotPhase4();
    const baseline = await getPayrollSettings(manager);
    try {
      const { payslipId } = await createFinalisedPayslip(manager, dir, weekStartOf("2030-06-03"));
      await page.context().clearCookies();
      await signIn(page, "maya@kestrel.test", SEED_PASSWORD);

      const expectDesktopShell = async (route: string) => {
        await expect(page.locator(".hl-app-header"), `${route} legacy header`).toBeVisible();
        await expect(page.locator(".hl-desktop-nav"), `${route} desktop nav`).toBeVisible();
        await expect(page.locator('[data-testid="deputy-topbar"]'), `${route} no Deputy topbar`).toHaveCount(0);
        await expect(page.locator('[data-testid="deputy-account-drawer"]'), `${route} no drawer`).toHaveCount(0);
        await expect(page.locator(".hl-mobile-nav"), `${route} mobile nav hidden`).toBeHidden();
        await expectNoHorizontalOverflow(page, `desktop manager ${route}`);
      };

      for (const [route, heading] of [
        ["/payroll", /payroll/i],
        ["/staff", /staff/i],
        ["/settings", /settings/i],
        ["/leave", /leave/i],
        ["/availability", /availability/i],
        ["/calendar", /calendar/i],
        ["/notifications", /notifications/i],
        ["/profile", /profile/i],
        ["/upcoming", /upcoming shifts/i],
        ["/available", /available shifts/i],
      ] as const) {
        await page.goto(route);
        await expectDesktopShell(route);
        const pageHead = page.locator(".hl-page-head");
        await expect(pageHead, `${route} desktop page head`).toBeVisible();
        await expect(pageHead.getByRole("heading", { level: 1 })).toContainText(heading);
      }

      await page.goto("/payroll");
      await expectDesktopShell("/payroll controls");
      await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
      await expect(page.locator('[data-testid="payroll-settings"]')).toBeVisible();
      await expect(page.locator('[data-testid="public-holidays"]')).toBeVisible();
      await expect(page.locator('[data-testid="pay-run-builder"]')).toBeVisible();

      await page.goto(`/payroll/payslips/${payslipId}`);
      await expectDesktopShell("/payroll/payslips/[id]");
      await expect(page.locator(".hl-page-head")).toBeVisible();
      await expect(page.locator('[data-testid="payslip-detail"]')).toBeVisible();
      await expect(page.locator('[data-testid="payroll-manager"]')).toHaveCount(0);
      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".hl-app-header")).toBeHidden();
      await expect(page.locator(".hl-page-head")).toBeHidden();
      await expect(page.locator('[data-testid="payslip-detail"]')).toBeVisible();
      await page.emulateMedia({ media: "screen" });

      await page.goto("/staff");
      await expectDesktopShell("/staff controls");
      await expect(page.locator("main table")).toBeVisible();
      await expect(page.locator("main table thead")).toContainText(/Staff/i);
      await expect(page.locator("main table thead")).toContainText(/Rate/i);
      await expect(page.getByLabel(/^search staff$/i)).toBeVisible();
      await expect(page.getByRole("button", { name: /^add staff$/i })).toBeVisible();
      const staffCards = page.locator('[data-testid="staff-card"]');
      if (await staffCards.count()) await expect(staffCards.first()).toBeHidden();

      await page.goto("/settings");
      await expectDesktopShell("/settings controls");
      const settingsTablist = page.getByRole("tablist", { name: /^settings sections$/i });
      await expect(settingsTablist).toBeVisible();
      await expect(settingsTablist).toHaveAttribute("aria-orientation", "vertical");
      await expect(settingsTablist.getByRole("tab", { name: /^Business$/i })).toBeVisible();
      await expect(page.locator(".hl-settings-layout")).toBeVisible();

      await page.goto("/leave");
      await expectDesktopShell("/leave controls");
      await expect(page.locator('[data-testid="leave-history"]')).toBeVisible();

      await page.goto("/availability");
      await expectDesktopShell("/availability controls");
      await expect(page.locator('[data-testid="weekly-availability"]')).toBeVisible();
      await expect(page.getByLabel(/^Unavailable date$/i)).toBeVisible();

      await page.goto("/calendar");
      await expectDesktopShell("/calendar controls");
      await expect(page.locator('[data-testid="calendar-week"]')).toBeVisible();
      await expect(page.locator('[data-testid="calendar-day"]')).toHaveCount(7);
      await expect(page.locator('[data-testid="calendar-mobile"]')).toBeHidden();

      await page.goto("/notifications");
      await expectDesktopShell("/notifications controls");
      await expect(page.locator('[data-testid="notifications-list"]')).toBeVisible();

      await page.goto("/profile");
      await expectDesktopShell("/profile controls");
      await expect(page.getByLabel(/^preferred name$/i)).toBeVisible();
      await expect(page.getByRole("button", { name: /^save profile$/i })).toBeVisible();
    } finally {
      await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
    }
  });

  test("AC-46 / AC-3: employee mobile/desktop shells and permitted pages stay unchanged while manager-only routes stay blocked", async ({
    page,
  }) => {
    for (const viewport of [MOBILE, DESKTOP]) {
      await page.context().clearCookies();
      await page.setViewportSize(viewport);
      await signIn(page, "owen@kestrel.test", SEED_PASSWORD);

      for (const route of ["/staff", "/settings"]) {
        const response = await page.goto(route, { waitUntil: "domcontentloaded" });
        const pathname = new URL(page.url()).pathname;
        expect(
          pathname !== route || response?.status() === 403 || response?.status() === 401,
          `employee must not view ${route} at ${viewport.width}px (got ${page.url()} status ${response?.status()})`,
        ).toBe(true);
        const text = await page.locator("body").innerText();
        expect(text, `employee ${route} must not leak manager data`).not.toMatch(
          /tessa@kestrel\.test|elizabeth@kestrel\.test|Add staff|Business name/i,
        );
      }

      await page.goto("/payroll");
      await expect(page.locator('[data-testid="payroll-employee"]')).toBeVisible();
      await expect(page.locator('[data-testid="payroll-manager"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="payroll-settings"]')).toHaveCount(0);
      await expectNoHorizontalOverflow(page, `employee ${viewport.width}px payroll`);

      await page.goto("/leave");
      if (viewport.width < 768) {
        await expect(page.locator('[data-testid="deputy-leave"]')).toBeVisible();
        await expect(page.locator('[data-testid="deputy-leave-review"]')).toHaveCount(0);
        await expect(page.getByRole("button", { name: /^new leave request$/i })).toBeVisible();
      } else {
        await expect(page.locator(".hl-app-header")).toBeVisible();
        await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
        await expect(page.locator(".hl-page-head h1")).toContainText(/leave/i);
      }

      await page.goto("/availability");
      if (viewport.width < 768) {
        await expect(page.locator('[data-testid="deputy-availability"]')).toBeVisible();
        await expect(page.locator('[data-testid="deputy-manager-availability"]')).toHaveCount(0);
      } else {
        await expect(page.locator('[data-testid="weekly-availability"]')).toBeVisible();
        await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
      }

      for (const route of ["/calendar", "/notifications", "/profile", "/upcoming", "/available"]) {
        await page.goto(route);
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("h1").first()).toBeVisible();
        await expectNoHorizontalOverflow(page, `employee ${viewport.width}px ${route}`);
      }

      if (viewport.width < 768) {
        await expect(page.locator(".hl-app--employee")).toBeVisible();
        await expect(page.locator('[data-testid="deputy-topbar"]')).toBeVisible();
        await expect(mobileNav(page)).toBeVisible();
        await expect(page.locator(".hl-app-header")).toHaveCount(0);
      } else {
        await page.goto("/home");
        await expect(page.locator(".hl-app-header")).toBeVisible();
        await expect(page.locator('[data-testid="deputy-topbar"]')).toHaveCount(0);
        await expect(page.locator(".hl-mobile-nav")).toBeHidden();
      }
    }
  });
});
