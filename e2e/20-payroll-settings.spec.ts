/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import { newClient } from "./support/http";
import { employeeClient, managerClient } from "./support/phase2";
import {
  cleanupPhase4,
  createHolidayRaw,
  deleteHolidayRaw,
  getHolidays,
  getPayrollSettings,
  patchPayrollSettingsRaw,
  snapshotPhase4,
  updateHolidayRaw,
} from "./support/phase4";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-24 / AC-3 / AC-33: payroll settings and public holiday management APIs,
// seeded tax/PAYG rules + estimate-only disclaimer, validation/RBAC, and
// manager /payroll config screens desktop 1280px + mobile 390px.

const NSW_2026_HOLIDAYS: Record<string, RegExp> = {
  "2026-01-01": /new year/i,
  "2026-01-26": /australia day/i,
  "2026-04-03": /good friday/i,
  "2026-04-04": /easter saturday/i,
  "2026-04-05": /easter sunday/i,
  "2026-04-06": /easter monday/i,
  "2026-04-25": /anzac/i,
  "2026-06-08": /king'?s birthday/i,
  "2026-10-05": /labour day/i,
  "2026-12-25": /christmas/i,
  "2026-12-26": /boxing/i,
};

test("AC-24 / AC-3 / AC-33 API: payroll settings defaults, seeded tax rules/disclaimer, manager updates, all-or-nothing validation and employee RBAC", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    const initial = baseline.settings;
    expect(initial.superRateBps).toBe(1200);
    expect(initial.overtimeThresholdMinutes).toBe(480);
    expect(initial.overtimeMultiplierBps).toBe(15000);
    expect(initial.weekdayMultiplierBps).toBe(10000);
    expect(initial.saturdayMultiplierBps).toBe(12500);
    expect(initial.sundayMultiplierBps).toBe(15000);
    expect(initial.publicHolidayMultiplierBps).toBe(25000);
    expect(Number.isFinite(Date.parse(String(initial.updatedAt)))).toBe(true);

    const taxRules = baseline.taxRules;
    expect(taxRules.taxYear).toBe("2025-26");
    expect(taxRules.medicareLevyBps).toBe(200);
    expect(String(taxRules.disclaimer)).toMatch(/estimate only/i);
    expect(String(taxRules.disclaimer)).toMatch(/not ATO/i);
    const expectedBrackets = [
      [0, 1820000, 0, 0],
      [1820000, 4500000, 0, 1600],
      [4500000, 13500000, 428800, 3000],
      [13500000, 19000000, 3128800, 3700],
      [19000000, null, 5163800, 4500],
    ];
    expect((taxRules.brackets as Array<any>).length).toBe(5);
    expectedBrackets.forEach(([lower, upper, base, rate], index) => {
      const bracket = (taxRules.brackets as Array<any>)[index];
      expect(bracket.lowerBoundCents).toBe(lower);
      expect(bracket.upperBoundCents).toBe(upper);
      expect(bracket.baseTaxCents).toBe(base);
      expect(bracket.rateBps).toBe(rate);
    });

    // Authenticated reads allowed for employees; unauth 401.
    const owenRead = await getPayrollSettings(owen);
    expect(owenRead.settings.superRateBps).toBe(1200);
    expectJsonError(await anon.get("/api/payroll/settings"), 401);

    // Employees cannot mutate settings.
    expectJsonError(
      await patchPayrollSettingsRaw(owen, { superRateBps: 1000 }),
      403,
    );
    expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1200);

    // Manager update persists + returns updated settings.
    const updated = await patchPayrollSettingsRaw(manager, {
      superRateBps: 1150,
      overtimeThresholdMinutes: 450,
      overtimeMultiplierBps: 17500,
      weekdayMultiplierBps: 10500,
      saturdayMultiplierBps: 13000,
      sundayMultiplierBps: 16000,
      publicHolidayMultiplierBps: 26000,
    });
    const updatedSettings = expectJsonContent(updated, 200).settings;
    expect(updatedSettings.superRateBps).toBe(1150);
    expect(updatedSettings.overtimeThresholdMinutes).toBe(450);
    expect(updatedSettings.overtimeMultiplierBps).toBe(17500);
    expect(updatedSettings.weekdayMultiplierBps).toBe(10500);
    expect(updatedSettings.saturdayMultiplierBps).toBe(13000);
    expect(updatedSettings.sundayMultiplierBps).toBe(16000);
    expect(updatedSettings.publicHolidayMultiplierBps).toBe(26000);
    expect((await getPayrollSettings(manager)).settings).toEqual(updatedSettings);

    // Invalid payloads -> 400 all-or-nothing with no partial writes.
    const invalidPayloads: Array<Record<string, unknown>> = [
      {},
      { superRateBps: 1150, unknownField: true },
      { medicareLevyBps: 250 },
      { superRateBps: 1150.5 },
      { superRateBps: "1200" },
      { superRateBps: -1 },
      { superRateBps: 10001 },
      { overtimeThresholdMinutes: 0 },
      { overtimeThresholdMinutes: 1441 },
      { overtimeThresholdMinutes: 30.5 },
      { overtimeMultiplierBps: 9999 },
      { overtimeMultiplierBps: 40001 },
      { weekdayMultiplierBps: 9999 },
      { saturdayMultiplierBps: 50001 },
      { sundayMultiplierBps: 12000.25 },
      { publicHolidayMultiplierBps: 0 },
    ];
    for (const payload of invalidPayloads) {
      expectJsonError(await patchPayrollSettingsRaw(manager, payload), 400);
    }
    const afterInvalid = await getPayrollSettings(manager);
    expect(afterInvalid.settings, "invalid PATCH must not partially update settings").toEqual(
      updatedSettings,
    );
    // Partial invalid payload containing one valid field must write nothing.
    expectJsonError(
      await patchPayrollSettingsRaw(manager, {
        superRateBps: 999,
        overtimeThresholdMinutes: 0,
      }),
      400,
    );
    expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1150);
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-24 / AC-3 / AC-33 API: seeded NSW public holidays and holiday CRUD validation/RBAC", async () => {
  const manager = await managerClient();
  const owen = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  const snapshot = snapshotPhase4();
  try {
    const holidays = await getHolidays(manager);
    expect(holidays.length).toBeGreaterThanOrEqual(11);
    // Sorted by date ASC, id ASC.
    const sortedDates = holidays.map((h) => String(h.date));
    expect(sortedDates).toEqual([...sortedDates].sort());
    for (const [date, pattern] of Object.entries(NSW_2026_HOLIDAYS)) {
      const holiday = holidays.find((h) => String(h.date) === date);
      expect(holiday, `seeded NSW holiday ${date} must be visible`).toBeTruthy();
      expect(String(holiday!.name)).toMatch(pattern);
      expect(Number(holiday!.id)).toBeGreaterThan(0);
      expect(Number.isFinite(Date.parse(String(holiday!.createdAt)))).toBe(true);
    }
    // Employee read allowed; unauth 401.
    expect((await getHolidays(owen)).length).toBe(holidays.length);
    expectJsonError(await anon.get("/api/payroll/holidays"), 401);

    // Employee mutations forbidden, no rows changed.
    const seededNewYear = holidays.find((h) => String(h.date) === "2026-01-01")!;
    expectJsonError(
      await createHolidayRaw(owen, { date: "2029-02-14", name: "Employee holiday" }),
      403,
    );
    expectJsonError(
      await updateHolidayRaw(owen, seededNewYear.id, { name: "Hacked" }),
      403,
    );
    expectJsonError(await deleteHolidayRaw(owen, seededNewYear.id), 403);
    const stillNewYear = (await getHolidays(manager)).find(
      (h) => Number(h.id) === Number(seededNewYear.id),
    );
    expect(stillNewYear, "employee mutation must not delete seeded holiday").toBeTruthy();
    expect(String(stillNewYear!.name)).toMatch(/new year/i);

    // Create custom holiday.
    const created = expectJsonContent(
      await createHolidayRaw(manager, { date: "2029-02-14", name: "Kestrel Day" }),
      201,
    ).holiday;
    expect(created.date).toBe("2029-02-14");
    expect(created.name).toBe("Kestrel Day");
    expect(Number.isFinite(Date.parse(String(created.createdAt)))).toBe(true);
    expect((await getHolidays(manager)).some((h) => h.date === "2029-02-14")).toBe(true);

    // Duplicate date -> 409.
    expectJsonError(
      await createHolidayRaw(manager, { date: "2029-02-14", name: "Duplicate" }),
      409,
    );
    // Invalid payloads -> 400 with no partial writes.
    const invalidHolidayPayloads: Array<Record<string, unknown>> = [
      { date: "2029-02-30", name: "Bad date" },
      { date: "14/02/2029", name: "Bad format" },
      { date: "2029-02-15", name: "" },
      { date: "2029-02-15", name: "   " },
      { date: "2029-02-15", name: "x".repeat(121) },
      { date: "2029-02-15" },
      { name: "Missing date" },
      { date: "2029-02-15", name: "Unknown field", extra: 1 },
    ];
    for (const payload of invalidHolidayPayloads) {
      expectJsonError(await createHolidayRaw(manager, payload), 400);
    }
    expect((await getHolidays(manager)).filter((h) => h.date === "2029-02-15").length).toBe(0);

    // Update holiday date/name; duplicate date 409; unknown 404; malformed id 400.
    const updated = expectJsonContent(
      await updateHolidayRaw(manager, created.id, { date: "2029-02-15", name: "Kestrel Day Updated" }),
      200,
    ).holiday;
    expect(updated.date).toBe("2029-02-15");
    expect(updated.name).toBe("Kestrel Day Updated");
    expectJsonError(
      await updateHolidayRaw(manager, created.id, { date: "2026-01-01" }),
      409,
    );
    expectJsonError(
      await updateHolidayRaw(manager, 999_999, { name: "Unknown" }),
      404,
    );
    expectJsonError(await updateHolidayRaw(manager, "abc", { name: "Bad id" }), 400);
    expectJsonError(await updateHolidayRaw(manager, created.id, {}), 400);
    expectJsonError(
      await updateHolidayRaw(manager, created.id, { name: "x", extra: true }),
      400,
    );
    expectJsonError(await deleteHolidayRaw(manager, 999_999), 404);
    expectJsonError(await deleteHolidayRaw(manager, "abc"), 400);

    // Delete custom holiday.
    const deleted = expectJsonContent(await deleteHolidayRaw(manager, created.id), 200);
    expect(deleted.deleted).toBe(true);
    expect(Number(deleted.id)).toBe(Number(created.id));
    expect((await getHolidays(manager)).some((h) => h.date === "2029-02-15")).toBe(false);
  } finally {
    await cleanupPhase4(snapshot, { manager });
  }
});

test("AC-24 / AC-35 UI desktop 1280px: manager edits payroll settings, sees PAYG rules/disclaimer, and adds/edits/removes public holidays with validation", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/payroll");
    await expect(page.locator("h1").first()).toContainText(/payroll/i);
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop manager payroll");

    // Settings inputs with defaults.
    const settings = page.locator('[data-testid="payroll-settings"]');
    await expect(settings).toBeVisible();
    const superInput = settings.getByLabel(/^superannuation rate \(%\)$/i);
    const thresholdInput = settings.getByLabel(/^daily overtime threshold \(hours\)$/i);
    const otInput = settings.getByLabel(/^overtime multiplier$/i);
    const weekdayInput = settings.getByLabel(/^weekday multiplier$/i);
    const saturdayInput = settings.getByLabel(/^saturday multiplier$/i);
    const sundayInput = settings.getByLabel(/^sunday multiplier$/i);
    const holidayInput = settings.getByLabel(/^public holiday multiplier$/i);
    for (const input of [
      superInput,
      thresholdInput,
      otInput,
      weekdayInput,
      saturdayInput,
      sundayInput,
      holidayInput,
    ]) {
      await expect(input).toBeVisible();
    }
    expect(Number(await superInput.inputValue())).toBe(12);
    expect(Number(await thresholdInput.inputValue())).toBe(8);
    expect(Number(await otInput.inputValue())).toBe(1.5);
    expect(Number(await weekdayInput.inputValue())).toBe(1);
    expect(Number(await saturdayInput.inputValue())).toBe(1.25);
    expect(Number(await sundayInput.inputValue())).toBe(1.5);
    expect(Number(await holidayInput.inputValue())).toBe(2.5);

    // PAYG rules + estimate disclaimer visible.
    const paygRules = page.locator('[data-testid="payg-rules"]');
    await expect(paygRules).toBeVisible();
    await expect(paygRules).toContainText("2025-26");
    for (const fragment of ["18,200", "16%", "45,000", "30%", "135,000", "37%", "190,000", "45%", "2% Medicare"]) {
      await expect(paygRules).toContainText(fragment);
    }
    const disclaimer = page.locator('[data-testid="payg-disclaimer"]');
    await expect(disclaimer).toBeVisible();
    await expect(disclaimer).toContainText(/estimate only/i);
    await expect(disclaimer).toContainText(/not ATO/i);

    // Valid settings edit persists.
    await superInput.fill("11.5");
    await thresholdInput.fill("7.5");
    await otInput.fill("1.75");
    const saveSettings = settings.getByRole("button", { name: /^save payroll settings$/i });
    const [settingsSaveRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/payroll/settings") &&
          res.request().method() === "PATCH" &&
          res.status() === 200,
      ),
      saveSettings.click(),
    ]);
    expect(settingsSaveRes.status()).toBe(200);
    const saved = await getPayrollSettings(manager);
    expect(saved.settings.superRateBps).toBe(1150);
    expect(saved.settings.overtimeThresholdMinutes).toBe(450);
    expect(saved.settings.overtimeMultiplierBps).toBe(17500);
    await page.reload();
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    expect(Number(await page.locator('[data-testid="payroll-settings"]').getByLabel(/^superannuation rate \(%\)$/i).inputValue())).toBe(11.5);
    expect(Number(await page.locator('[data-testid="payroll-settings"]').getByLabel(/^daily overtime threshold \(hours\)$/i).inputValue())).toBe(7.5);

    // Invalid UI settings show role=alert and write nothing.
    const superAfterReload = page.locator('[data-testid="payroll-settings"]').getByLabel(/^superannuation rate \(%\)$/i);
    await superAfterReload.fill("150");
    await page.locator('[data-testid="payroll-settings"]').getByRole("button", { name: /^save payroll settings$/i }).click();
    const settingsError = page.locator('[data-testid="payroll-settings-error"]');
    await expect(settingsError).toBeVisible();
    await expect(settingsError).toHaveAttribute("role", "alert");
    expect((await getPayrollSettings(manager)).settings.superRateBps).toBe(1150);

    // Public holidays: seeded rows visible; add/edit/remove custom holiday.
    const holidaysSection = page.locator('[data-testid="public-holidays"]');
    await expect(holidaysSection).toBeVisible();
    const newYearRow = holidaysSection.locator('[data-testid="holiday-row"][data-holiday-date="2026-01-01"]');
    await expect(newYearRow).toBeVisible();
    await expect(newYearRow).toContainText(/new year/i);

    const addHolidayTrigger = holidaysSection.getByRole("button", { name: /^add public holiday$/i });
    await addHolidayTrigger.click();
    const addDialog = page.getByRole("dialog", { name: /^add public holiday$/i });
    await expect(addDialog).toBeVisible();
    await addDialog.getByLabel(/^date$/i).fill("2029-02-14");
    await addDialog.getByLabel(/^name$/i).fill("E2E Holiday");
    const [holidayCreateRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/payroll/holidays") &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      addDialog.getByRole("button", { name: /^save holiday$/i }).click(),
    ]);
    expect(holidayCreateRes.status()).toBe(201);
    await expect(addDialog).toBeHidden();
    const customRow = holidaysSection.locator(
      '[data-testid="holiday-row"][data-holiday-date="2029-02-14"]',
    );
    await expect(customRow).toBeVisible();
    await expect(customRow).toContainText("E2E Holiday");

    // Duplicate date shows in-dialog alert, keeps dialog open, writes nothing.
    await addHolidayTrigger.click();
    await expect(addDialog).toBeVisible();
    await addDialog.getByLabel(/^date$/i).fill("2026-01-01");
    await addDialog.getByLabel(/^name$/i).fill("Duplicate New Year");
    await addDialog.getByRole("button", { name: /^save holiday$/i }).click();
    const dialogAlert = addDialog.getByRole("alert");
    await expect(dialogAlert).toBeVisible();
    await expect(addDialog).toBeVisible();
    // Escape closes and restores focus to the trigger.
    await page.keyboard.press("Escape");
    await expect(addDialog).toBeHidden();
    await expect(addHolidayTrigger).toBeFocused();
    expect(
      (await getHolidays(manager)).filter((h) => h.date === "2026-01-01").length,
    ).toBe(1);

    // Edit custom holiday.
    await customRow.getByRole("button", { name: /^edit$/i }).click();
    const editDialog = page.getByRole("dialog", { name: /^edit public holiday$/i });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel(/^date$/i)).toHaveValue("2029-02-14");
    await expect(editDialog.getByLabel(/^name$/i)).toHaveValue("E2E Holiday");
    await editDialog.getByLabel(/^name$/i).fill("E2E Holiday Edited");
    const [holidayPatchRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/payroll/holidays/") &&
          res.request().method() === "PATCH" &&
          res.status() === 200,
      ),
      editDialog.getByRole("button", { name: /^save holiday$/i }).click(),
    ]);
    expect(holidayPatchRes.status()).toBe(200);
    await expect(editDialog).toBeHidden();
    await expect(customRow).toContainText("E2E Holiday Edited");

    // Remove custom holiday directly.
    const [holidayDeleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/payroll/holidays/") &&
          res.request().method() === "DELETE" &&
          res.status() === 200,
      ),
      customRow.getByRole("button", { name: /^remove$/i }).click(),
    ]);
    expect(holidayDeleteRes.status()).toBe(200);
    await expect(customRow).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "desktop manager payroll after actions");
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});

test("AC-24 / AC-35 UI mobile 390px: manager payroll settings/holidays fit without overflow, touch targets >= 40px, holiday dialog fits and closes on Escape", async ({
  page,
}) => {
  const manager = await managerClient();
  const snapshot = snapshotPhase4();
  const baseline = await getPayrollSettings(manager);
  try {
    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/payroll");
    await expect(page.locator('[data-testid="deputy-topbar"] h1')).toContainText(/^payroll$/i);
    await expect(page.locator('[data-testid="payroll-manager"]')).toBeVisible();
    await expect(page.locator('[data-testid="payroll-manager"]')).toHaveClass(/\bhl-dep-payroll\b/);
    await expectNoHorizontalOverflow(page, "mobile manager payroll");

    const settings = page.locator('[data-testid="payroll-settings"]');
    await expect(settings).toBeVisible();
    const saveButton = settings.getByRole("button", { name: /^save payroll settings$/i });
    const saveBox = await saveButton.boundingBox();
    expect(saveBox).toBeTruthy();
    expect(saveBox!.height, "mobile Save payroll settings touch target must be >= 40px").toBeGreaterThanOrEqual(40);
    await settings.getByLabel(/^sunday multiplier$/i).fill("1.6");
    const [saveRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/payroll/settings") &&
          res.request().method() === "PATCH" &&
          res.status() === 200,
      ),
      saveButton.click(),
    ]);
    expect(saveRes.status()).toBe(200);
    expect((await getPayrollSettings(manager)).settings.sundayMultiplierBps).toBe(16000);

    await expect(page.locator('[data-testid="payg-disclaimer"]')).toContainText(/estimate only/i);
    const holidaysSection = page.locator('[data-testid="public-holidays"]');
    await expect(holidaysSection).toBeVisible();
    const addTrigger = holidaysSection.getByRole("button", { name: /^add public holiday$/i });
    const addBox = await addTrigger.boundingBox();
    expect(addBox!.height).toBeGreaterThanOrEqual(40);
    await addTrigger.click();
    const dialog = page.getByRole("dialog", { name: /^add public holiday$/i });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).toBeTruthy();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(-1);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391);
    await expectNoHorizontalOverflow(page, "mobile manager add holiday dialog open");
    await dialog.getByLabel(/^date$/i).fill("2029-03-01");
    await dialog.getByLabel(/^name$/i).fill("Mobile Holiday");
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/payroll/holidays") &&
          res.request().method() === "POST" &&
          res.status() === 201,
      ),
      dialog.getByRole("button", { name: /^save holiday$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    await expect(dialog).toBeHidden();
    const row = holidaysSection.locator('[data-testid="holiday-row"][data-holiday-date="2029-03-01"]');
    await expect(row).toBeVisible();
    await expect(row).toContainText("Mobile Holiday");
    const removeButton = row.getByRole("button", { name: /^remove$/i });
    const removeBox = await removeButton.boundingBox();
    expect(removeBox!.height).toBeGreaterThanOrEqual(40);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/payroll/holidays/") &&
          res.request().method() === "DELETE" &&
          res.status() === 200,
      ),
      removeButton.click(),
    ]);
    await expect(row).toHaveCount(0);

    // Dialog Escape closes and restores focus; no overflow.
    await addTrigger.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(addTrigger).toBeFocused();
    await expectNoHorizontalOverflow(page, "mobile manager payroll after actions");
  } finally {
    await cleanupPhase4(snapshot, { manager, baselineSettings: baseline });
  }
});
