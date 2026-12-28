/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  loadDirectory,
  managerClient,
  sydneyToday,
} from "./support/phase2";
import {
  approveTimesheet,
  approveTimesheetRaw,
  bulkApproveRaw,
  cleanupPhase3,
  clockIn,
  clockOut,
  createManualEntryFor,
  createManualEntryRaw,
  createTodayShift,
  getTimesheetEntry,
  listTimesheets,
  manualEntryPayload,
  patchTimesheet,
  patchTimesheetRaw,
  rejectTimesheet,
  rejectTimesheetRaw,
  reopenTimesheetRaw,
  resubmitTimesheet,
  resubmitTimesheetRaw,
  setClockSessionStartedAt,
  snapshotPhase3,
  localToUtcIso,
} from "./support/phase3";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-21 / AC-23 / AC-3 / AC-33: employee timesheet view (own entries grouped
// by local week, totals, pending/approved/rejected pills, scheduled vs actual,
// variance/late/early), edit pending/rejected with audit, resubmit rejected,
// approved read-only, own-only isolation, desktop + mobile 390px.

test("AC-23 / AC-3 / AC-33 API: employee own-only timesheet list/filters/detail, pending edits with audit, rejected resubmit loop and approved immutability", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  let tempLocationId: number | null = null;
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const managerId = dir.staffId("maya@kestrel.test");

    // Manager-authored manual entries for fixed future weeks.
    const e1 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-06",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC23 E1 pending" },
    );
    expect(e1.status).toBe("pending");
    expect(e1.source).toBe("manual");
    expect(e1.employeeName).toBe("Owen Patel");
    expect(Number(e1.employeeId)).toBe(owenId);
    expect(e1.workDate).toBe("2028-03-06");
    expect(e1.startedAt).toBe(localToUtcIso("2028-03-06", "09:00"));
    expect(e1.endedAt).toBe(localToUtcIso("2028-03-06", "17:00"));
    expect(Number(e1.breakMinutes)).toBe(30);
    expect(Number(e1.payableMinutes)).toBe(450);
    expect(Number(e1.payableHours)).toBeCloseTo(7.5, 2);
    expect(e1.locationName).toBe("Digipark Sydney");
    expect(e1.areaName).toBe("Manager/Supervisor");
    expect(e1.shiftId).toBeNull();
    expect(e1.scheduledStartAt).toBeNull();
    expect(e1.varianceMinutes).toBeNull();
    expect(e1.varianceHours).toBeNull();
    expect(e1.isLate).toBe(false);
    expect(e1.isEarly).toBe(false);
    expect(e1.rejectionReason).toBeNull();
    expect(Number(e1.createdBy)).toBe(managerId);
    expect(e1.createdByName).toBe("Maya Lin");
    expect(e1.editedBy).toBeNull();
    expect(e1.approvedBy).toBeNull();
    expect(e1.rejectedBy).toBeNull();
    expect(e1.payRunId).toBeNull();

    const e2 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-08",
      "09:00",
      "13:00",
      { breakMinutes: 0, notes: "AC23 E2 approve" },
    );
    const e3 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-15",
      "10:00",
      "14:30",
      { breakMinutes: 30, notes: "AC23 E3 reject/resubmit" },
    );
    expect(Number(e3.payableMinutes)).toBe(240);
    const t1 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-03-06",
      "10:00",
      "14:00",
      { breakMinutes: 0, notes: "AC23 T1 foreign", areaName: "Guest Experience" },
    );

    // Employee list: own entries only, grouped into local Mon-Sun weeks with totals.
    const list = await listTimesheets(owen);
    const entries = list.entries as Array<any>;
    const ownIds = entries.map((entry) => Number(entry.id));
    expect(ownIds).toEqual(expect.arrayContaining([Number(e1.id), Number(e2.id), Number(e3.id)]));
    expect(ownIds).not.toContain(Number(t1.id));
    for (const entry of entries) {
      expect(Number(entry.employeeId)).toBe(owenId);
    }
    const ownOrder = [e3, e2, e1].map((entry) => ownIds.indexOf(Number(entry.id)));
    expect(ownOrder[0]).toBeLessThan(ownOrder[1]);
    expect(ownOrder[1]).toBeLessThan(ownOrder[2]);
    expect(Number(list.totalPayableMinutes)).toBe(
      entries.reduce((sum, entry) => sum + Number(entry.payableMinutes), 0),
    );
    expect(Number(list.totalPayableHours)).toBeCloseTo(Number(list.totalPayableMinutes) / 60, 2);

    const weeks = list.weeks as Array<any>;
    const week1 = weeks.find((week) => week.weekStart === "2028-03-06");
    expect(week1, "week of 2028-03-06 must group E1+E2").toBeTruthy();
    expect(week1.weekEnd).toBe("2028-03-12");
    expect(week1.entryIds).toEqual(expect.arrayContaining([Number(e1.id), Number(e2.id)]));
    expect(week1.entryIds).not.toContain(Number(e3.id));
    expect(Number(week1.totalPayableMinutes)).toBe(690);
    expect(Number(week1.totalPayableHours)).toBeCloseTo(11.5, 2);
    const week2 = weeks.find((week) => week.weekStart === "2028-03-13");
    expect(week2).toBeTruthy();
    expect(week2.weekEnd).toBe("2028-03-19");
    expect(week2.entryIds).toContain(Number(e3.id));
    expect(Number(week2.totalPayableMinutes)).toBe(240);
    // Newest week first.
    const weekStarts = weeks.map((week) => week.weekStart);
    expect([...weekStarts].sort().reverse()).toEqual(weekStarts);

    // Filters: weekStart/date/status/location; invalid filters 400; foreign employeeId 403.
    const filteredWeek = await listTimesheets(owen, { weekStart: "2028-03-06" });
    const weekIds = (filteredWeek.entries as Array<any>).map((entry) => Number(entry.id));
    expect(weekIds).toEqual(expect.arrayContaining([Number(e1.id), Number(e2.id)]));
    expect(weekIds).not.toContain(Number(e3.id));
    expect(weekIds).not.toContain(Number(t1.id));
    expectJsonError(await owen.get("/api/timesheets?weekStart=2028-03-07"), 400);
    expectJsonError(await owen.get("/api/timesheets?weekStart=not-a-date"), 400);

    const filteredDate = await listTimesheets(owen, { date: "2028-03-08" });
    expect((filteredDate.entries as Array<any>).map((entry) => Number(entry.id))).toEqual([
      Number(e2.id),
    ]);
    const filteredStatus = await listTimesheets(owen, { status: "pending" });
    expect((filteredStatus.entries as Array<any>).length).toBeGreaterThanOrEqual(3);
    expect((filteredStatus.entries as Array<any>).every((entry) => entry.status === "pending")).toBe(
      true,
    );
    expectJsonError(await owen.get("/api/timesheets?status=bogus"), 400);
    expectJsonError(await owen.get(`/api/timesheets?employeeId=${tessaId}`), 403);
    expectJsonError(await owen.get("/api/timesheets?locationId=999999"), 400);
    const ownEmployeeFilter = await listTimesheets(owen, { employeeId: owenId });
    expect((ownEmployeeFilter.entries as Array<any>).length).toBeGreaterThanOrEqual(3);
    const tempLocation = await createTemporaryLocation(manager, "AC23 Temp Location");
    tempLocationId = Number(tempLocation.id);
    const otherLocation = await listTimesheets(owen, { locationId: tempLocationId });
    expect((otherLocation.entries as Array<any>).map((item) => Number(item.id))).not.toContain(
      Number(e1.id),
    );

    // Detail: own readable; foreign 403; unknown 404.
    expect((await getTimesheetEntry(owen, e1.id)).id).toBe(Number(e1.id));
    expectJsonError(await tessa.get(`/api/timesheets/${e1.id}`), 403);
    expectJsonError(await owen.get("/api/timesheets/999999"), 404);

    // Employee cannot call manager-only endpoints.
    expectJsonError(
      await createManualEntryRaw(owen, manualEntryPayload(dir, "owen@kestrel.test", "2028-03-20", "09:00", "10:00")),
      403,
    );
    expectJsonError(await approveTimesheetRaw(owen, e2.id), 403);
    expectJsonError(await rejectTimesheetRaw(owen, e2.id, "self reject"), 403);
    expectJsonError(await reopenTimesheetRaw(owen, e2.id), 403);
    expectJsonError(await bulkApproveRaw(owen, [e2.id]), 403);
    expect((await getTimesheetEntry(manager, e2.id)).status).toBe("pending");

    // Edit own pending entry with validation and audit fields.
    const editedE1 = await patchTimesheet(owen, e1.id, {
      startedAt: localToUtcIso("2028-03-06", "09:00"),
      endedAt: localToUtcIso("2028-03-06", "17:30"),
      breakMinutes: 45,
      notes: "AC23 E1 edited",
    });
    expect(editedE1.status).toBe("pending");
    expect(editedE1.notes).toBe("AC23 E1 edited");
    expect(Number(editedE1.breakMinutes)).toBe(45);
    expect(Number(editedE1.payableMinutes)).toBe(465);
    expect(Number(editedE1.payableHours)).toBeCloseTo(7.75, 2);
    expect(Number(editedE1.editedBy)).toBe(owenId);
    expect(editedE1.editedByName).toBe("Owen Patel");
    expect(Number.isFinite(Date.parse(String(editedE1.editedAt)))).toBe(true);
    expect(editedE1.workDate).toBe("2028-03-06");

    for (const [label, payload] of [
      [
        "reversed times",
        {
          startedAt: localToUtcIso("2028-03-06", "17:00"),
          endedAt: localToUtcIso("2028-03-06", "09:00"),
        },
      ],
      ["break equals span", { breakMinutes: 540 }],
      ["negative break", { breakMinutes: -5 }],
      ["unknown field", { notes: "x", status: "approved" }],
      ["notes too long", { notes: "x".repeat(1001) }],
      ["empty patch", {}],
    ] as Array<[string, Record<string, unknown>]>) {
      expectJsonError(await patchTimesheetRaw(owen, e1.id, payload), 400);
      const unchanged = await getTimesheetEntry(owen, e1.id);
      expect(unchanged.notes, `${label} must not change notes`).toBe("AC23 E1 edited");
      expect(Number(unchanged.payableMinutes), `${label} must not change payable`).toBe(465);
    }
    // Another employee cannot edit or resubmit owen's entry.
    expectJsonError(await patchTimesheetRaw(tessa, e1.id, { notes: "hacked" }), 403);
    expect((await getTimesheetEntry(owen, e1.id)).notes).toBe("AC23 E1 edited");

    // Manager approves E2; approved entries are read-only to employees.
    const approvedE2 = await approveTimesheet(manager, e2.id);
    expect(approvedE2.status).toBe("approved");
    expect(Number(approvedE2.approvedBy)).toBe(managerId);
    expect(approvedE2.approvedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(approvedE2.approvedAt)))).toBe(true);
    expectJsonError(await patchTimesheetRaw(owen, e2.id, { notes: "edit approved" }), 409);
    expectJsonError(await resubmitTimesheetRaw(owen, e2.id), 409);
    expect((await getTimesheetEntry(owen, e2.id)).notes).toBe("AC23 E2 approve");
    // Pending entry cannot be resubmitted.
    expectJsonError(await resubmitTimesheetRaw(owen, e1.id), 409);

    // Reject E3 with reason; rejected edit/resubmit/approve loop.
    const rejectedE3 = await rejectTimesheet(manager, e3.id, "Missing break");
    expect(rejectedE3.status).toBe("rejected");
    expect(rejectedE3.rejectionReason).toBe("Missing break");
    expect(Number(rejectedE3.rejectedBy)).toBe(managerId);
    expect(rejectedE3.rejectedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(rejectedE3.rejectedAt)))).toBe(true);
    expectJsonError(await approveTimesheetRaw(manager, e3.id), 409);
    expectJsonError(await rejectTimesheetRaw(manager, e3.id, "again"), 409);

    // Foreign rejected entry still cannot be resubmitted by another employee.
    await rejectTimesheet(manager, t1.id, "AC23 T1 rejected");
    expectJsonError(await resubmitTimesheetRaw(owen, t1.id), 403);
    expect((await getTimesheetEntry(manager, t1.id)).status).toBe("rejected");

    const editedRejected = await patchTimesheet(owen, e3.id, {
      endedAt: localToUtcIso("2028-03-15", "15:00"),
      breakMinutes: 30,
      notes: "AC23 E3 edited rejected",
    });
    expect(editedRejected.status).toBe("rejected");
    expect(editedRejected.rejectionReason).toBe("Missing break");
    expect(Number(editedRejected.payableMinutes)).toBe(270);
    expect(Number(editedRejected.editedBy)).toBe(owenId);

    const resubmitted = await resubmitTimesheet(owen, e3.id);
    expect(resubmitted.status).toBe("pending");
    expect(resubmitted.rejectionReason).toBeNull();
    expect(resubmitted.resubmittedAt).toBeTruthy();
    expect(Number.isFinite(Date.parse(String(resubmitted.resubmittedAt)))).toBe(true);
    expect(Number(resubmitted.editedBy)).toBe(owenId);
    expect(resubmitted.editedAt).toBe(editedRejected.editedAt);
    expect(resubmitted.approvedBy).toBeNull();
    expectJsonError(await resubmitTimesheetRaw(owen, e3.id), 409);

    const approvedE3 = await approveTimesheet(manager, e3.id);
    expect(approvedE3.status).toBe("approved");
    expect(Number(approvedE3.approvedBy)).toBe(managerId);
    expectJsonError(await patchTimesheetRaw(owen, e3.id, { notes: "edit approved E3" }), 409);

    // Employee notifications for management decisions (approve + reject).
    const notificationsRes = await owen.get("/api/notifications");
    const notifications = (expectJsonContent(notificationsRes, 200).notifications ?? []) as Array<any>;
    const approvedNote = notifications.find(
      (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(e2.id),
    );
    expect(approvedNote, "approval must notify the employee").toBeTruthy();
    expect(approvedNote.entityType).toBe("timesheet_entry");
    expect(String(approvedNote.title).trim().length).toBeGreaterThan(0);
    expect(String(approvedNote.body).trim().length).toBeGreaterThan(0);
    const rejectedNote = notifications.find(
      (n) => n.type === "timesheet_rejected" && Number(n.entityId) === Number(e3.id),
    );
    expect(rejectedNote, "rejection must notify the employee").toBeTruthy();
    expect(rejectedNote.entityType).toBe("timesheet_entry");
    expect(String(rejectedNote.body)).toContain("Missing break");
    expect(
      notifications.some(
        (n) => n.type === "timesheet_rejected" && Number(n.entityId) === Number(e1.id),
      ),
    ).toBe(false);

    // Tessa never receives Owen's notification entities or entries.
    const tessaList = await listTimesheets(tessa);
    expect((tessaList.entries as Array<any>).some((entry) => Number(entry.id) === Number(e1.id))).toBe(
      false,
    );
  } finally {
    await cleanupPhase3(snapshot, { manager });
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-21 / AC-23 / AC-35 UI desktop: employee /timesheets weekly groups, totals, pills, scheduled vs actual/variance/late/early, edit dialog and rejected resubmit", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const pendingEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-06",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC23 UI pending" },
    );
    const approvedEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-07",
      "09:00",
      "13:00",
      { breakMinutes: 0, notes: "AC23 UI approved" },
    );
    const rejectedEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-08",
      "09:00",
      "11:00",
      { breakMinutes: 0, notes: "AC23 UI rejected" },
    );
    await approveTimesheet(manager, approvedEntry.id);
    await rejectTimesheet(manager, rejectedEntry.id, "Wrong break");

    // Linked clock entry today for scheduled/actual/variance/late/early display.
    const todayShift = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "00:00",
      endTime: "23:59",
      breakMinutes: 0,
      notes: "AC23 UI linked shift",
    });
    createdShiftIds.push(todayShift.id);
    const session = await clockIn(owen, {
      shiftId: todayShift.id,
      notes: "AC23 UI linked clock",
    });
    const today = sydneyToday();
    // Actual start 00:10 local (late > 5 min) and clock out now (early unless near midnight).
    setClockSessionStartedAt(session.id, localToUtcIso(today, "00:10"));
    const clockOutBody = await clockOut(owen, {});
    const linkedEntry = clockOutBody.entry as Record<string, any>;
    expect(linkedEntry.workDate).toBe(today);
    expect(linkedEntry.isLate).toBe(true);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "desktop employee timesheets");

    const container = page.locator('[data-testid="employee-timesheets"]');
    await expect(container).toBeVisible();

    const weekGroup = container.locator('[data-testid="timesheet-week"][data-week-start="2028-03-06"]');
    await expect(weekGroup).toBeVisible();
    await expect(weekGroup).toHaveAttribute("data-total-payable-minutes", "810");
    await expect(weekGroup.locator('[data-testid="timesheet-week-total"]')).toContainText(/13\.5\s*h/i);

    const pendingRow = weekGroup.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${pendingEntry.id}"]`,
    );
    await expect(pendingRow).toBeVisible();
    await expect(pendingRow).toHaveAttribute("data-status", "pending");
    await expect(pendingRow).toHaveAttribute("data-work-date", "2028-03-06");
    await expect(pendingRow.locator('[data-testid="entry-status"]')).toHaveText(/^pending$/i);
    await expect(pendingRow.locator('[data-testid="entry-actual"]')).toContainText(/9:00\s*am/i);
    await expect(pendingRow.locator('[data-testid="entry-actual"]')).toContainText(/5:00\s*pm/i);
    await expect(pendingRow.locator('[data-testid="entry-break"]')).toContainText(/30\s*min/i);
    await expect(pendingRow.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "450",
    );
    await expect(pendingRow.locator('[data-testid="entry-payable"]')).toContainText(/7\.5\s*h/i);
    await expect(pendingRow.locator('[data-testid="entry-scheduled"]')).toHaveCount(0);
    await expect(pendingRow.locator('[data-testid="entry-variance"]')).toHaveCount(0);
    await expect(pendingRow.locator('[data-testid="entry-late"]')).toHaveCount(0);
    await expect(pendingRow.locator('[data-testid="entry-early"]')).toHaveCount(0);
    await expect(pendingRow.locator('[data-testid="entry-notes"]')).toContainText("AC23 UI pending");

    const approvedRow = weekGroup.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${approvedEntry.id}"]`,
    );
    await expect(approvedRow).toBeVisible();
    await expect(approvedRow).toHaveAttribute("data-status", "approved");
    await expect(approvedRow.locator('[data-testid="entry-status"]')).toHaveText(/^approved$/i);
    await expect(approvedRow.locator('[data-testid="entry-approval-meta"]')).toContainText(/Maya Lin/);
    await expect(approvedRow.getByRole("button", { name: /^edit$/i })).toHaveCount(0);
    await expect(approvedRow.getByRole("button", { name: /^resubmit$/i })).toHaveCount(0);

    const rejectedRow = weekGroup.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${rejectedEntry.id}"]`,
    );
    await expect(rejectedRow).toBeVisible();
    await expect(rejectedRow).toHaveAttribute("data-status", "rejected");
    await expect(rejectedRow.locator('[data-testid="entry-status"]')).toHaveText(/^rejected$/i);
    await expect(rejectedRow.locator('[data-testid="entry-rejection-reason"]')).toContainText(
      "Wrong break",
    );
    await expect(rejectedRow.getByRole("button", { name: /^edit$/i })).toBeVisible();
    await expect(rejectedRow.getByRole("button", { name: /^resubmit$/i })).toBeVisible();

    // Linked entry displays scheduled vs actual, variance data and indicators.
    const linkedRow = container.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${linkedEntry.id}"]`,
    );
    await expect(linkedRow).toBeVisible();
    await expect(linkedRow.locator('[data-testid="entry-scheduled"]')).toContainText(
      /12:00\s*am/i,
    );
    await expect(linkedRow.locator('[data-testid="entry-scheduled"]')).toContainText(
      /11:59\s*pm/i,
    );
    await expect(linkedRow.locator('[data-testid="entry-variance"]')).toHaveAttribute(
      "data-variance-minutes",
      String(linkedEntry.varianceMinutes),
    );
    await expect(linkedRow.locator('[data-testid="entry-late"]')).toBeVisible();
    if (linkedEntry.isEarly) {
      await expect(linkedRow.locator('[data-testid="entry-early"]')).toBeVisible();
    } else {
      await expect(linkedRow.locator('[data-testid="entry-early"]')).toHaveCount(0);
    }

    // Edit pending entry via accessible dialog; values persist and audit renders.
    await pendingRow.getByRole("button", { name: /^edit$/i }).click();
    const editDialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel(/^date$/i)).toHaveValue("2028-03-06");
    await expect(editDialog.getByLabel(/^start time$/i)).toHaveValue("09:00");
    await expect(editDialog.getByLabel(/^end time$/i)).toHaveValue("17:00");
    await expect(editDialog.getByLabel(/unpaid break/i)).toHaveValue("30");
    await expect(editDialog.getByLabel(/^notes$/i)).toHaveValue("AC23 UI pending");
    await editDialog.getByLabel(/^end time$/i).fill("18:00");
    await editDialog.getByLabel(/unpaid break/i).fill("45");
    await editDialog.getByLabel(/^notes$/i).fill("AC23 UI pending edited");
    await editDialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(editDialog).toBeHidden();

    // 09:00-18:00 = 540m minus 45m break = 495m (8.25h).
    await expect(pendingRow.locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "495",
    );
    await expect(pendingRow.locator('[data-testid="entry-payable"]')).toContainText(/8\.25\s*h/i);
    await expect(pendingRow.locator('[data-testid="entry-audit-meta"]')).toContainText(/Owen Patel/);
    await expect(pendingRow.locator('[data-testid="entry-notes"]')).toContainText(
      "AC23 UI pending edited",
    );
    await expect(pendingRow.locator('[data-testid="entry-status"]')).toHaveText(/^pending$/i);
    const persistedPending = await getTimesheetEntry(owen, pendingEntry.id);
    expect(persistedPending.notes).toBe("AC23 UI pending edited");
    expect(Number(persistedPending.breakMinutes)).toBe(45);
    expect(Number(persistedPending.payableMinutes)).toBe(495);
    expect(Number(persistedPending.editedBy)).toBe(owenId);
    expect(persistedPending.editedAt).toBeTruthy();

    // Escape closes the edit dialog without changes and restores focus.
    const editTrigger = pendingRow.getByRole("button", { name: /^edit$/i });
    await editTrigger.click();
    await expect(editDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editDialog).toBeHidden();
    await expect(editTrigger).toBeFocused();

    // Resubmit rejected entry -> pending in the UI and API.
    await rejectedRow.getByRole("button", { name: /^resubmit$/i }).click();
    await expect(rejectedRow).toHaveAttribute("data-status", "pending");
    await expect(rejectedRow.locator('[data-testid="entry-status"]')).toHaveText(/^pending$/i);
    await expect(rejectedRow.locator('[data-testid="entry-rejection-reason"]')).toHaveCount(0);
    const resubmitted = await getTimesheetEntry(owen, rejectedEntry.id);
    expect(resubmitted.status).toBe("pending");
    expect(resubmitted.rejectionReason).toBeNull();
    expect(resubmitted.resubmittedAt).toBeTruthy();
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
  }
});

test("AC-23 / AC-35 UI mobile: employee /timesheets weekly cards, pills, edit dialog fit and resubmit at 390px without overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const pendingEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-06",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC23 mobile pending" },
    );
    const approvedEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-13",
      "09:00",
      "13:00",
      { breakMinutes: 0, notes: "AC23 mobile approved" },
    );
    const rejectedEntry = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-03-08",
      "09:00",
      "11:00",
      { breakMinutes: 0, notes: "AC23 mobile rejected" },
    );
    await approveTimesheet(manager, approvedEntry.id);
    await rejectTimesheet(manager, rejectedEntry.id, "Mobile reject");

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "mobile employee timesheets");

    const container = page.locator('[data-testid="employee-timesheets"]');
    await expect(container).toBeVisible();
    const week1 = container.locator('[data-testid="timesheet-week"][data-week-start="2028-03-06"]');
    await expect(week1).toBeVisible();
    await expect(week1).toHaveAttribute("data-total-payable-minutes", "570");
    await expect(week1.locator('[data-testid="timesheet-week-total"]')).toContainText(/9\.5\s*h/i);
    const week2 = container.locator('[data-testid="timesheet-week"][data-week-start="2028-03-13"]');
    await expect(week2).toBeVisible();
    await expect(week2).toHaveAttribute("data-total-payable-minutes", "240");

    const pendingRow = week1.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${pendingEntry.id}"]`,
    );
    const rejectedRow = week1.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${rejectedEntry.id}"]`,
    );
    const approvedRow = week2.locator(
      `[data-testid="timesheet-entry"][data-entry-id="${approvedEntry.id}"]`,
    );
    await expect(pendingRow.locator('[data-testid="entry-status"]')).toHaveText(/^pending$/i);
    await expect(rejectedRow.locator('[data-testid="entry-status"]')).toHaveText(/^rejected$/i);
    await expect(approvedRow.locator('[data-testid="entry-status"]')).toHaveText(/^approved$/i);

    const editButton = pendingRow.getByRole("button", { name: /^edit$/i });
    const editBox = await editButton.boundingBox();
    expect(editBox, "Edit button must render on mobile").toBeTruthy();
    expect(editBox!.height, "mobile Edit touch target must be >= 40px").toBeGreaterThanOrEqual(40);
    await editButton.click();
    const editDialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expect(editDialog).toBeVisible();
    const dialogBox = await editDialog.boundingBox();
    expect(dialogBox).toBeTruthy();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(-1);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(391);
    await expectNoHorizontalOverflow(page, "mobile employee edit dialog");
    await page.keyboard.press("Escape");
    await expect(editDialog).toBeHidden();

    const resubmitButton = rejectedRow.getByRole("button", { name: /^resubmit$/i });
    const resubmitBox = await resubmitButton.boundingBox();
    expect(resubmitBox!.height, "mobile Resubmit touch target must be >= 40px").toBeGreaterThanOrEqual(
      40,
    );
    await resubmitButton.click();
    await expect(rejectedRow).toHaveAttribute("data-status", "pending");
    await expect(rejectedRow.locator('[data-testid="entry-status"]')).toHaveText(/^pending$/i);
    await expect(approvedRow.getByRole("button", { name: /^edit$/i })).toHaveCount(0);
    const resubmitted = await getTimesheetEntry(owen, rejectedEntry.id);
    expect(resubmitted.status).toBe("pending");
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});
