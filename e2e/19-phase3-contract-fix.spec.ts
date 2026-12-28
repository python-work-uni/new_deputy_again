/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator } from "@playwright/test";
import {
  employeeClient,
  loadDirectory,
  managerClient,
  createShift,
  type Directory,
} from "./support/phase2";
import {
  cleanupPhase3,
  clockIn,
  clockOut,
  clockOutRaw,
  createManualEntry,
  createTodayShift,
  getBreakRows,
  getClock,
  getClockSessionRow,
  getTimesheetEntry,
  listTimesheets,
  localToUtcIso,
  setBreakStartedAt,
  setClockSessionStartedMinutesAgo,
  snapshotPhase3,
  startBreak,
} from "./support/phase3";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { withDb } from "./support/db";

// Phase 3 acceptance correction regressions (verifier RYA-40 gaps):
// Gap 1 (AC-20/AC-21/AC-33): immediate/sub-minute/break-covered/zero-payable
// clock-out must reject 400 with the session active, active break open and no
// leaked entry/partial writes; successful backdated clock-outs and stored-entry
// reads derive payable/variance/late/early only from actual timestamps/breaks
// (no forced 60s validation window and no min-1 payable patch).
// Gap 2 (AC-21/AC-22/AC-23/AC-35): Edit timesheet entry and Add manual entry
// dialogs expose a labelled End date so overnight entries prefill the next-day
// end date, save, recalculate and fit at 1280px and 390px without overflow.

async function createOvernightEntry(
  manager: Awaited<ReturnType<typeof managerClient>>,
  directory: Directory,
  employeeEmail: string,
  startDate: string,
  endDate: string,
  opts: { startTime?: string; endTime?: string; breakMinutes?: number; notes?: string } = {},
): Promise<Record<string, any>> {
  const employee = directory.staffByEmail(employeeEmail);
  return createManualEntry(manager, {
    employeeId: Number(employee.id),
    locationId: Number(employee.primaryLocationId),
    areaId: Number(employee.areaId),
    startedAt: localToUtcIso(startDate, opts.startTime ?? "22:00"),
    endedAt: localToUtcIso(endDate, opts.endTime ?? "06:00"),
    breakMinutes: opts.breakMinutes ?? 0,
    notes: opts.notes ?? "",
  });
}

async function expectDialogFits(dialog: Locator, viewportWidth: number, label: string): Promise<void> {
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label}: dialog must render a bounding box`).toBeTruthy();
  expect(box!.x, `${label}: dialog left edge inside viewport`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${label}: dialog right edge inside viewport`).toBeLessThanOrEqual(
    viewportWidth + 1,
  );
}

test("AC-20 / AC-21 / AC-33 API regression: sub-minute/zero-payable and break-covered clock-out reject 400 with active session, open break and no entry; backdated clock-out metrics stay consistent", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const locationId = dir.locationId("Kestrel Pavilion");
    const floorLeadId = dir.areaId("Manager/Supervisor");
    const guestDeskId = dir.areaId("Guest Experience");

    // Unscheduled session with an active break: immediate clock-out is zero payable.
    const session = await clockIn(owen, {
      locationId,
      areaId: floorLeadId,
      notes: "Gap1 unscheduled immediate",
    });
    const activeBreak = await startBreak(owen);
    const breakId = activeBreak.break.id;
    const beforeCount = ((await listTimesheets(owen)).entries as Array<any>).length;

    const immediateError = expectJsonError(await clockOutRaw(owen, {}), 400);
    expect(immediateError.length).toBeGreaterThan(0);
    const afterReject = await getClock(owen);
    expect(afterReject.activeSession, "session must stay active after rejected clock-out").toBeTruthy();
    expect(afterReject.activeSession.id).toBe(session.id);
    expect(afterReject.activeSession.active).toBe(true);
    expect(afterReject.activeSession.endedAt).toBeNull();
    expect(afterReject.activeSession.isOnBreak).toBe(true);
    expect(afterReject.activeSession.activeBreak?.id).toBe(breakId);
    expect(getClockSessionRow(session.id)?.ended_at ?? null).toBeNull();
    const breaksAfterReject = getBreakRows(session.id);
    expect(breaksAfterReject.length).toBe(1);
    expect(breaksAfterReject[0].ended_at ?? null).toBeNull();
    expect(((await listTimesheets(owen)).entries as Array<any>).length).toBe(beforeCount);

    // Backdate start + active break; successful clock-out auto-closes the break
    // and persists payable = duration - breaks without any min-1 substitution.
    setClockSessionStartedMinutesAgo(session.id, 120);
    setBreakStartedAt(breakId, new Date(Date.now() - 30 * 60_000).toISOString());
    const out = await clockOut(owen, {});
    const entry = out.entry;
    expect(out.session.active).toBe(false);
    expect(entry.status).toBe("pending");
    expect(entry.source).toBe("clock");
    expect(Number(entry.employeeId)).toBe(owenId);
    expect(entry.shiftId).toBeNull();
    expect(entry.scheduledStartAt).toBeNull();
    expect(entry.varianceMinutes).toBeNull();
    expect(entry.varianceHours).toBeNull();
    expect(entry.isLate).toBe(false);
    expect(entry.isEarly).toBe(false);

    const closedBreaks = getBreakRows(session.id);
    expect(closedBreaks.length).toBe(1);
    expect(closedBreaks[0].ended_at).toBeTruthy();
    expect(String(closedBreaks[0].ended_at)).toBe(String(entry.endedAt));
    const expectedBreakMinutes = closedBreaks.reduce(
      (sum, row) =>
        sum +
        Math.max(
          0,
          Math.floor(
            (Date.parse(String(row.ended_at)) - Date.parse(String(row.started_at))) / 60_000,
          ),
        ),
      0,
    );
    const expectedDuration = Math.floor(
      (Date.parse(String(entry.endedAt)) - Date.parse(String(entry.startedAt))) / 60_000,
    );
    expect(expectedDuration).toBeGreaterThanOrEqual(119);
    expect(Number(entry.breakMinutes)).toBe(expectedBreakMinutes);
    expect(Number(entry.breakMinutes)).toBeGreaterThanOrEqual(29);
    expect(Number(entry.payableMinutes)).toBe(expectedDuration - expectedBreakMinutes);
    expect(Number(entry.payableMinutes)).toBeGreaterThan(0);
    expect(Number(entry.payableHours)).toBeCloseTo(Number(entry.payableMinutes) / 60, 2);
    const persisted = await getTimesheetEntry(owen, entry.id);
    expect(persisted.startedAt).toBe(entry.startedAt);
    expect(persisted.endedAt).toBe(entry.endedAt);
    expect(Number(persisted.breakMinutes)).toBe(expectedBreakMinutes);
    expect(Number(persisted.payableMinutes)).toBe(Number(entry.payableMinutes));

    // Break-covered span (break >= duration) rejects 400 without closing the
    // session/break or creating an entry.
    const session2 = await clockIn(tessa, {
      locationId,
      areaId: guestDeskId,
      notes: "Gap1 break-covered",
    });
    const tessaBefore = ((await listTimesheets(tessa)).entries as Array<any>).length;
    const coveredBreak = await startBreak(tessa);
    setClockSessionStartedMinutesAgo(session2.id, 30);
    setBreakStartedAt(
      coveredBreak.break.id,
      new Date(Date.now() - 45 * 60_000).toISOString(),
    );
    const coveredError = expectJsonError(await clockOutRaw(tessa, {}), 400);
    expect(coveredError.length).toBeGreaterThan(0);
    const stillOnBreak = await getClock(tessa);
    expect(stillOnBreak.activeSession?.id).toBe(session2.id);
    expect(stillOnBreak.activeSession?.active).toBe(true);
    expect(stillOnBreak.activeSession?.endedAt).toBeNull();
    expect(stillOnBreak.activeSession?.isOnBreak).toBe(true);
    expect(stillOnBreak.activeSession?.activeBreak?.id).toBe(coveredBreak.break.id);
    expect(getClockSessionRow(session2.id)?.ended_at ?? null).toBeNull();
    const tessaBreaks = getBreakRows(session2.id);
    expect(tessaBreaks.length).toBe(1);
    expect(tessaBreaks[0].ended_at ?? null).toBeNull();
    expect(((await listTimesheets(tessa)).entries as Array<any>).length).toBe(tessaBefore);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-20 / AC-21 / AC-33 API regression: scheduled sub-minute clock-out rejects 400; backdated scheduled clock-out derives variance and late/early flags from stored timestamps", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const shift = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "Gap1 scheduled sub-minute shift",
    });
    createdShiftIds.push(shift.id);
    const session = await clockIn(owen, {
      shiftId: shift.id,
      notes: "Gap1 scheduled immediate",
    });
    const beforeCount = ((await listTimesheets(owen)).entries as Array<any>).length;

    const immediateError = expectJsonError(await clockOutRaw(owen, {}), 400);
    expect(immediateError.length).toBeGreaterThan(0);
    const active = await getClock(owen);
    expect(active.activeSession?.id).toBe(session.id);
    expect(active.activeSession?.active).toBe(true);
    expect(active.activeSession?.endedAt).toBeNull();
    expect(((await listTimesheets(owen)).entries as Array<any>).length).toBe(beforeCount);

    // Backdate the scheduled session, then clock out successfully.
    setClockSessionStartedMinutesAgo(session.id, 90);
    const out = await clockOut(owen, {});
    const entry = out.entry;
    expect(entry.status).toBe("pending");
    expect(entry.source).toBe("clock");
    expect(Number(entry.employeeId)).toBe(owenId);
    expect(Number(entry.shiftId)).toBe(Number(shift.id));
    expect(entry.scheduledStartAt).toBe(shift.startAt);
    expect(entry.scheduledEndAt).toBe(shift.endAt);
    expect(Number(entry.scheduledBreakMinutes)).toBe(30);
    const scheduledPayable =
      Math.floor(
        (Date.parse(String(shift.endAt)) - Date.parse(String(shift.startAt))) / 60_000,
      ) - 30;
    expect(Number(entry.scheduledPayableMinutes)).toBe(scheduledPayable);

    const duration = Math.floor(
      (Date.parse(String(entry.endedAt)) - Date.parse(String(entry.startedAt))) / 60_000,
    );
    expect(duration).toBeGreaterThanOrEqual(89);
    const breakMinutes = Number(entry.breakMinutes);
    expect(breakMinutes).toBe(0);
    const payable = duration - breakMinutes;
    expect(Number(entry.payableMinutes)).toBe(payable);
    expect(Number(entry.payableMinutes)).toBeGreaterThan(0);
    expect(Number(entry.payableHours)).toBeCloseTo(payable / 60, 2);

    const variance = payable - scheduledPayable;
    expect(Number(entry.varianceMinutes)).toBe(variance);
    expect(Number(entry.varianceHours)).toBe(Math.round((variance / 60) * 100) / 100);

    const expectedLate = Math.max(
      0,
      Math.floor(
        (Date.parse(String(entry.startedAt)) - Date.parse(String(entry.scheduledStartAt))) /
          60_000,
      ),
    );
    const expectedEarly = Math.max(
      0,
      Math.floor(
        (Date.parse(String(entry.scheduledEndAt)) - Date.parse(String(entry.endedAt))) / 60_000,
      ),
    );
    expect(Number(entry.lateMinutes)).toBe(expectedLate);
    expect(entry.isLate).toBe(expectedLate > 5);
    expect(Number(entry.earlyMinutes)).toBe(expectedEarly);
    expect(entry.isEarly).toBe(expectedEarly > 5);

    const persisted = await getTimesheetEntry(owen, entry.id);
    for (const key of [
      "payableMinutes",
      "breakMinutes",
      "varianceMinutes",
      "varianceHours",
      "lateMinutes",
      "earlyMinutes",
    ]) {
      expect(Number(persisted[key]), `persisted ${key} must match clock-out entry`).toBe(
        Number(entry[key]),
      );
    }
    expect(persisted.isLate).toBe(entry.isLate);
    expect(persisted.isEarly).toBe(entry.isEarly);
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
});

test("AC-20 / AC-21 / AC-33 API regression: stored sub-minute clock entry read metrics derive from actual timestamps and breaks (no min-1 payable patch)", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const shift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2028-06-05",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "Gap1 stored sub-minute shift",
    });
    createdShiftIds.push(shift.id);
    const startedAt = localToUtcIso("2028-06-05", "09:00");
    const endedAt = new Date(Date.parse(startedAt) + 30_000).toISOString();
    const nowIso = new Date().toISOString();
    const scheduledPayable =
      Math.floor(
        (Date.parse(String(shift.endAt)) - Date.parse(String(shift.startAt))) / 60_000,
      ) - 30;
    const entryId = withDb((db) => {
      const result = db
        .prepare(
          `INSERT INTO timesheet_entries (
             employee_id, shift_id, location_id, area_id, work_date,
             started_at, ended_at, break_minutes, payable_minutes,
             scheduled_start_at, scheduled_end_at, scheduled_break_minutes, scheduled_payable_minutes,
             notes, status, source, created_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 30, ?, ?, 'pending', 'clock', ?, ?, ?)`,
        )
        .run(
          owenId,
          Number(shift.id),
          Number(shift.locationId),
          Number(shift.areaId),
          "2028-06-05",
          startedAt,
          endedAt,
          shift.startAt,
          shift.endAt,
          scheduledPayable,
          "Gap1 stored sub-minute clock",
          owenId,
          nowIso,
          nowIso,
        );
      return Number(result.lastInsertRowid);
    });

    const read = expectJsonContent(await owen.get(`/api/timesheets/${entryId}`), 200)
      .entry as Record<string, any>;
    expect(read.workDate).toBe("2028-06-05");
    expect(read.startedAt).toBe(startedAt);
    expect(read.endedAt).toBe(endedAt);
    expect(Number(read.breakMinutes)).toBe(0);
    expect(Number(read.payableMinutes)).toBe(0);
    expect(Number(read.payableHours)).toBe(0);
    expect(Number(read.scheduledPayableMinutes)).toBe(scheduledPayable);
    expect(Number(read.varianceMinutes)).toBe(0 - scheduledPayable);
    expect(Number(read.varianceHours)).toBe(
      Math.round(((-scheduledPayable) / 60) * 100) / 100,
    );

    const list = await listTimesheets(owen, { weekStart: "2028-06-05" });
    const listed = (list.entries as Array<any>).find((item) => Number(item.id) === entryId);
    expect(listed, "seeded stored entry must appear in the list").toBeTruthy();
    expect(Number(listed.payableMinutes)).toBe(0);
    expect(Number(listed.payableHours)).toBe(0);
    expect(Number(listed.varianceMinutes)).toBe(-scheduledPayable);
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
});

test("AC-21 / AC-23 / AC-35 UI desktop 1280px: employee edits overnight entry with prefilled next-day End date, saves, recalculates and shows audit without validation alert", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const entry = await createOvernightEntry(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-06-06",
      "2028-06-07",
      { breakMinutes: 30, notes: "Gap2 employee overnight" },
    );
    expect(entry.workDate).toBe("2028-06-06");
    expect(entry.startedAt).toBe(localToUtcIso("2028-06-06", "22:00"));
    expect(entry.endedAt).toBe(localToUtcIso("2028-06-07", "06:00"));
    expect(Number(entry.payableMinutes)).toBe(450);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "desktop employee overnight timesheets");

    const row = page.locator(
      `[data-testid="employee-timesheets"] [data-testid="timesheet-entry"][data-entry-id="${entry.id}"]`,
    );
    await expect(row).toBeVisible();
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "450",
    );
    await row.getByRole("button", { name: /^edit$/i }).click();

    const dialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expectDialogFits(dialog, 1280, "desktop employee overnight edit dialog");
    await expect(dialog.getByLabel(/^date$/i)).toHaveValue("2028-06-06");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-06-07");
    await expect(dialog.getByLabel(/^start time$/i)).toHaveValue("22:00");
    await expect(dialog.getByLabel(/^end time$/i)).toHaveValue("06:00");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByLabel(/^end time$/i).fill("07:00");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 employee overnight edited");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();

    // 22:00 -> 07:00 next day = 540m - 30m break = 510m (8.5 h).
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "510",
    );
    await expect(row.locator('[data-testid="entry-payable"]')).toContainText(/8\.5\s*h/i);
    await expect(row.locator('[data-testid="entry-notes"]')).toContainText(
      "Gap2 employee overnight edited",
    );
    await expect(row.locator('[data-testid="entry-audit-meta"]')).toContainText(/Owen Patel/);
    await expect(row).toHaveAttribute("data-status", "pending");
    await expectNoHorizontalOverflow(page, "desktop employee overnight after edit");

    const persisted = await getTimesheetEntry(owen, entry.id);
    expect(persisted.workDate).toBe("2028-06-06");
    expect(persisted.startedAt).toBe(localToUtcIso("2028-06-06", "22:00"));
    expect(persisted.endedAt).toBe(localToUtcIso("2028-06-07", "07:00"));
    expect(Number(persisted.breakMinutes)).toBe(30);
    expect(Number(persisted.payableMinutes)).toBe(510);
    expect(Number(persisted.editedBy)).toBe(owenId);
    expect(Number.isFinite(Date.parse(String(persisted.editedAt)))).toBe(true);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-22 / AC-35 UI desktop 1280px: manager edits overnight entry with next-day End date prefill, saves and records audit", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase3();
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const entry = await createOvernightEntry(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-06-13",
      "2028-06-14",
      { breakMinutes: 0, notes: "Gap2 manager overnight" },
    );
    expect(entry.workDate).toBe("2028-06-13");
    expect(entry.endedAt).toBe(localToUtcIso("2028-06-14", "06:00"));
    expect(Number(entry.payableMinutes)).toBe(480);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "desktop manager overnight timesheets");
    await page
      .locator('[data-testid="timesheet-filters"]')
      .getByLabel(/^week of$/i)
      .fill("2028-06-12");

    const row = page.locator(
      `[data-testid="manager-timesheets"] [data-testid="manager-timesheet-entry"][data-entry-id="${entry.id}"]`,
    );
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: /^edit$/i }).click();

    const dialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expectDialogFits(dialog, 1280, "desktop manager overnight edit dialog");
    await expect(dialog.getByLabel(/^date$/i)).toHaveValue("2028-06-13");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-06-14");
    await expect(dialog.getByLabel(/^start time$/i)).toHaveValue("22:00");
    await expect(dialog.getByLabel(/^end time$/i)).toHaveValue("06:00");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByLabel(/^end time$/i).fill("06:30");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 manager overnight edited");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();

    // 22:00 -> 06:30 next day = 510m, no break = 510m (8.5 h).
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "510",
    );
    await expect(row.locator('[data-testid="entry-notes"]')).toContainText(
      "Gap2 manager overnight edited",
    );
    await expect(row.locator('[data-testid="entry-audit-meta"]')).toContainText(/Maya Lin/);
    await expectNoHorizontalOverflow(page, "desktop manager overnight after edit");

    const persisted = await getTimesheetEntry(manager, entry.id);
    expect(persisted.workDate).toBe("2028-06-13");
    expect(persisted.startedAt).toBe(localToUtcIso("2028-06-13", "22:00"));
    expect(persisted.endedAt).toBe(localToUtcIso("2028-06-14", "06:30"));
    expect(Number(persisted.payableMinutes)).toBe(510);
    expect(Number(persisted.editedBy)).toBe(managerId);
    expect(Number.isFinite(Date.parse(String(persisted.editedAt)))).toBe(true);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-21 / AC-22 / AC-35 UI desktop 1280px: manager Add manual entry defaults End date to Date, rejects same-date End time <= Start time with alert, then creates overnight entry with next-day End date", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase3();
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "desktop manager manual timesheets");

    await page.getByRole("button", { name: /^add manual entry$/i }).click();
    const dialog = page.getByRole("dialog", { name: /^add manual entry$/i });
    await expectDialogFits(dialog, 1280, "desktop manager add manual dialog");
    await dialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await dialog.getByLabel(/^location$/i).selectOption({ label: "Kestrel Pavilion" });
    await dialog.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
    await dialog.getByLabel(/^date$/i).fill("2028-06-20");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-06-20");
    await dialog.getByLabel(/^start time$/i).fill("22:00");
    await dialog.getByLabel(/^end time$/i).fill("06:00");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 same-date overnight invalid");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("alert")).toBeVisible();

    const invalidList = await listTimesheets(manager, { weekStart: "2028-06-19" });
    expect(
      (invalidList.entries as Array<any>).some(
        (item) => item.notes === "Gap2 same-date overnight invalid",
      ),
    ).toBe(false);

    await dialog.getByLabel(/^end date$/i).fill("2028-06-21");
    await dialog.getByLabel(/unpaid break/i).fill("30");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 overnight manual desktop");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();

    const weekList = await listTimesheets(manager, { weekStart: "2028-06-19" });
    const created = (weekList.entries as Array<any>).find(
      (item) => item.notes === "Gap2 overnight manual desktop",
    );
    expect(created, "overnight manual entry must be created via the dialog").toBeTruthy();
    expect(created.workDate).toBe("2028-06-20");
    expect(created.startedAt).toBe(localToUtcIso("2028-06-20", "22:00"));
    expect(created.endedAt).toBe(localToUtcIso("2028-06-21", "06:00"));
    expect(Number(created.breakMinutes)).toBe(30);
    expect(Number(created.payableMinutes)).toBe(450);
    expect(created.status).toBe("pending");
    expect(created.source).toBe("manual");
    expect(Number(created.createdBy)).toBe(managerId);
    expect(Number(created.employeeId)).toBe(tessaId);
    expect(created.shiftId).toBeNull();
    expect(created.scheduledStartAt).toBeNull();
    expect(created.varianceMinutes).toBeNull();

    await page
      .locator('[data-testid="timesheet-filters"]')
      .getByLabel(/^week of$/i)
      .fill("2028-06-19");
    const row = page.locator(
      `[data-testid="manager-timesheets"] [data-testid="manager-timesheet-entry"][data-entry-id="${created.id}"]`,
    );
    await expect(row).toBeVisible();
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "450",
    );
    await expect(row.locator('[data-testid="entry-employee"]')).toContainText(/Tessa Brooks/);
    await expectNoHorizontalOverflow(page, "desktop manager overnight manual created");
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-21 / AC-23 / AC-35 UI mobile 390px: employee overnight edit dialog fits without overflow, prefills next-day End date and saves", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const entry = await createOvernightEntry(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-07-04",
      "2028-07-05",
      { breakMinutes: 30, notes: "Gap2 mobile employee overnight" },
    );
    expect(entry.workDate).toBe("2028-07-04");
    expect(Number(entry.payableMinutes)).toBe(450);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "mobile employee overnight timesheets");

    const row = page.locator(
      `[data-testid="employee-timesheets"] [data-testid="timesheet-entry"][data-entry-id="${entry.id}"]`,
    );
    await expect(row).toBeVisible();
    const editButton = row.getByRole("button", { name: /^edit$/i });
    const editBox = await editButton.boundingBox();
    expect(editBox).toBeTruthy();
    expect(editBox!.height).toBeGreaterThanOrEqual(40);
    await editButton.click();

    const dialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expectDialogFits(dialog, 390, "mobile employee overnight edit dialog");
    await expectNoHorizontalOverflow(page, "mobile employee overnight edit dialog open");
    await expect(dialog.getByLabel(/^date$/i)).toHaveValue("2028-07-04");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-07-05");
    await expect(dialog.getByLabel(/^start time$/i)).toHaveValue("22:00");
    await expect(dialog.getByLabel(/^end time$/i)).toHaveValue("06:00");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByLabel(/^end time$/i).fill("06:30");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 mobile employee overnight edited");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();

    // 22:00 -> 06:30 next day = 510m - 30m break = 480m (8 h).
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "480",
    );
    await expect(row.locator('[data-testid="entry-payable"]')).toContainText(/8\s*h/i);
    await expect(row.locator('[data-testid="entry-notes"]')).toContainText(
      "Gap2 mobile employee overnight edited",
    );
    await expect(row.locator('[data-testid="entry-audit-meta"]')).toContainText(/Owen Patel/);
    await expectNoHorizontalOverflow(page, "mobile employee overnight after edit");

    const persisted = await getTimesheetEntry(owen, entry.id);
    expect(persisted.workDate).toBe("2028-07-04");
    expect(persisted.endedAt).toBe(localToUtcIso("2028-07-05", "06:30"));
    expect(Number(persisted.breakMinutes)).toBe(30);
    expect(Number(persisted.payableMinutes)).toBe(480);
    expect(Number(persisted.editedBy)).toBe(owenId);
    expect(Number.isFinite(Date.parse(String(persisted.editedAt)))).toBe(true);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-22 / AC-35 UI mobile 390px: manager overnight edit dialog fits without overflow, prefills next-day End date and saves", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase3();
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const entry = await createOvernightEntry(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-07-11",
      "2028-07-12",
      { breakMinutes: 0, notes: "Gap2 mobile manager overnight" },
    );
    expect(entry.workDate).toBe("2028-07-11");
    expect(Number(entry.payableMinutes)).toBe(480);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "mobile manager overnight timesheets");
    await page
      .locator('[data-testid="timesheet-filters"]')
      .getByLabel(/^week of$/i)
      .fill("2028-07-10");

    const row = page.locator(
      `[data-testid="manager-timesheets"] [data-testid="manager-timesheet-entry"][data-entry-id="${entry.id}"]`,
    );
    await expect(row).toBeVisible();
    const editButton = row.getByRole("button", { name: /^edit$/i });
    const editBox = await editButton.boundingBox();
    expect(editBox).toBeTruthy();
    expect(editBox!.height).toBeGreaterThanOrEqual(40);
    await editButton.click();

    const dialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expectDialogFits(dialog, 390, "mobile manager overnight edit dialog");
    await expectNoHorizontalOverflow(page, "mobile manager overnight edit dialog open");
    await expect(dialog.getByLabel(/^date$/i)).toHaveValue("2028-07-11");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-07-12");
    await expect(dialog.getByLabel(/^start time$/i)).toHaveValue("22:00");
    await expect(dialog.getByLabel(/^end time$/i)).toHaveValue("06:00");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByLabel(/^end time$/i).fill("07:00");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 mobile manager overnight edited");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();

    // 22:00 -> 07:00 next day = 540m (9 h), no break.
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "540",
    );
    await expect(row.locator('[data-testid="entry-notes"]')).toContainText(
      "Gap2 mobile manager overnight edited",
    );
    await expect(row.locator('[data-testid="entry-audit-meta"]')).toContainText(/Maya Lin/);
    await expectNoHorizontalOverflow(page, "mobile manager overnight after edit");

    const persisted = await getTimesheetEntry(manager, entry.id);
    expect(persisted.workDate).toBe("2028-07-11");
    expect(persisted.endedAt).toBe(localToUtcIso("2028-07-12", "07:00"));
    expect(Number(persisted.payableMinutes)).toBe(540);
    expect(Number(persisted.editedBy)).toBe(managerId);
    expect(Number.isFinite(Date.parse(String(persisted.editedAt)))).toBe(true);
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});

test("AC-21 / AC-22 / AC-35 UI mobile 390px: manager Add manual entry dialog defaults End date to Date, creates overnight entry with next-day End date and fits without overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const snapshot = snapshotPhase3();
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "mobile manager manual timesheets");

    await page.getByRole("button", { name: /^add manual entry$/i }).click();
    const dialog = page.getByRole("dialog", { name: /^add manual entry$/i });
    await expectDialogFits(dialog, 390, "mobile manager add manual dialog");
    await expectNoHorizontalOverflow(page, "mobile manager add manual dialog open");
    await dialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await dialog.getByLabel(/^location$/i).selectOption({ label: "Kestrel Pavilion" });
    await dialog.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
    await dialog.getByLabel(/^date$/i).fill("2028-07-18");
    await expect(dialog.getByLabel(/^end date$/i)).toHaveValue("2028-07-18");
    await dialog.getByLabel(/^start time$/i).fill("22:00");
    await dialog.getByLabel(/^end date$/i).fill("2028-07-19");
    await dialog.getByLabel(/^end time$/i).fill("06:00");
    await dialog.getByLabel(/unpaid break/i).fill("30");
    await dialog.getByLabel(/^notes$/i).fill("Gap2 overnight manual mobile");
    await dialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(dialog).toBeHidden();
    await expectNoHorizontalOverflow(page, "mobile manager add manual dialog closed");

    const weekList = await listTimesheets(manager, { weekStart: "2028-07-17" });
    const created = (weekList.entries as Array<any>).find(
      (item) => item.notes === "Gap2 overnight manual mobile",
    );
    expect(created, "overnight manual entry must be created via the mobile dialog").toBeTruthy();
    expect(created.workDate).toBe("2028-07-18");
    expect(created.startedAt).toBe(localToUtcIso("2028-07-18", "22:00"));
    expect(created.endedAt).toBe(localToUtcIso("2028-07-19", "06:00"));
    expect(Number(created.breakMinutes)).toBe(30);
    expect(Number(created.payableMinutes)).toBe(450);
    expect(created.status).toBe("pending");
    expect(created.source).toBe("manual");
    expect(Number(created.createdBy)).toBe(managerId);
    expect(Number(created.employeeId)).toBe(tessaId);
    expect(created.shiftId).toBeNull();
    expect(created.scheduledStartAt).toBeNull();
    expect(created.varianceMinutes).toBeNull();

    await page
      .locator('[data-testid="timesheet-filters"]')
      .getByLabel(/^week of$/i)
      .fill("2028-07-17");
    const row = page.locator(
      `[data-testid="manager-timesheets"] [data-testid="manager-timesheet-entry"][data-entry-id="${created.id}"]`,
    );
    await expect(row).toBeVisible();
    await expect(row.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "450",
    );
    await expect(row.locator('[data-testid="entry-employee"]')).toContainText(/Tessa Brooks/);
    await expectNoHorizontalOverflow(page, "mobile manager overnight manual created");
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});
