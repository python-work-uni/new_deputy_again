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
  bulkApprove,
  bulkApproveRaw,
  cleanupPhase3,
  clockIn,
  clockOut,
  createManualEntryFor,
  createManualEntryRaw,
  createTodayShift,
  getTimesheetEntry,
  listTimesheets,
  localToUtcIso,
  manualEntryPayload,
  patchTimesheet,
  patchTimesheetRaw,
  rejectTimesheet,
  rejectTimesheetRaw,
  reopenTimesheet,
  reopenTimesheetRaw,
  resubmitTimesheet,
  resubmitTimesheetRaw,
  setClockSessionStartedAt,
  setEntryPayRunId,
  snapshotPhase3,
} from "./support/phase3";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-21 / AC-22 / AC-18 / AC-3 / AC-33 / AC-35: manager timesheet review —
// manual entries with clock-out validation, filters, edit, approve/reject with
// required reason, bulk-approve atomicity, reopen lock guard, approval metadata
// and employee notifications; manager review workspace desktop + mobile 390px.

test("AC-21 / AC-22 / AC-18 / AC-33 API: manual entries, filters, edit, approve/reject reason, rejected resubmit loop, bulk atomicity, reopen lock and notifications", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  let liamDeactivated = false;
  let tempLocationId: number | null = null;
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const tempLocation = await createTemporaryLocation(manager, "AC22 Temp Location");
    tempLocationId = Number(tempLocation.id);
    dir.locations.push(tempLocation);
    const owenId = dir.staffId("owen@kestrel.test");
    const tessaId = dir.staffId("tessa@kestrel.test");
    const liamId = dir.staffId("liam@kestrel.test");

    // Manager manual entry: pending, source manual, audit creator, unscheduled.
    const m1 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-04-03",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC22 manual owen" },
    );
    expect(m1.status).toBe("pending");
    expect(m1.source).toBe("manual");
    expect(m1.employeeName).toBe("Owen Patel");
    expect(Number(m1.employeeId)).toBe(owenId);
    expect(m1.workDate).toBe("2028-04-03");
    expect(m1.startedAt).toBe(localToUtcIso("2028-04-03", "09:00"));
    expect(m1.endedAt).toBe(localToUtcIso("2028-04-03", "17:00"));
    expect(Number(m1.breakMinutes)).toBe(30);
    expect(Number(m1.payableMinutes)).toBe(450);
    expect(Number(m1.payableHours)).toBeCloseTo(7.5, 2);
    expect(Number(m1.createdBy)).toBe(managerId);
    expect(m1.createdByName).toBe("Maya Lin");
    expect(m1.shiftId).toBeNull();
    expect(m1.scheduledStartAt).toBeNull();
    expect(m1.varianceMinutes).toBeNull();
    expect(m1.editedBy).toBeNull();
    expect(m1.approvedBy).toBeNull();
    expect(m1.rejectedBy).toBeNull();
    expect(m1.rejectionReason).toBeNull();
    expect(m1.payRunId).toBeNull();

    const m2 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-04-03",
      "10:00",
      "14:00",
      { breakMinutes: 0, notes: "AC22 manual tessa", locationName: tempLocation.name, areaName: "Guest Experience" },
    );
    const m3 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-04-05",
      "09:00",
      "13:00",
      { breakMinutes: 0, notes: "AC22 reject flow" },
    );
    expect(m2.locationName).toBe(tempLocation.name);
    expect(Number(m2.employeeId)).toBe(tessaId);

    // Manual entry validation matches clock-out and writes nothing on failure.
    const baseline = await listTimesheets(manager);
    const baselineCount = (baseline.entries as Array<any>).length;
    const validPayload = manualEntryPayload(
      dir,
      "owen@kestrel.test",
      "2028-04-06",
      "09:00",
      "17:00",
      { breakMinutes: 30 },
    );
    const invalidManualPayloads: Array<[string, Record<string, unknown>]> = [
      ["reversed times", { ...validPayload, startedAt: localToUtcIso("2028-04-06", "17:00"), endedAt: localToUtcIso("2028-04-06", "09:00") }],
      ["equal times", { ...validPayload, endedAt: validPayload.startedAt }],
      ["negative break", { ...validPayload, breakMinutes: -1 }],
      ["break equal span", { ...validPayload, breakMinutes: 480 }],
      ["span over 24h", { ...validPayload, endedAt: localToUtcIso("2028-04-07", "09:01") }],
      ["unknown employee", { ...validPayload, employeeId: 999_999 }],
      ["unknown location", { ...validPayload, locationId: 999_999 }],
      ["unknown area", { ...validPayload, areaId: 999_999 }],
      ["missing employee", (() => { const copy = { ...validPayload }; delete copy.employeeId; return copy; })()],
      ["unknown shiftId field", { ...validPayload, shiftId: 1 }],
      ["notes too long", { ...validPayload, notes: "x".repeat(1001) }],
    ];
    for (const [, payload] of invalidManualPayloads) {
      expectJsonError(await createManualEntryRaw(manager, payload), 400);
    }
    // Inactive employees cannot be given manual entries.
    const deactivate = await manager.patch(`/api/staff/${liamId}`, { data: { active: false } });
    expectJsonContent(deactivate, 200);
    liamDeactivated = true;
    expectJsonError(
      await createManualEntryRaw(
        manager,
        manualEntryPayload(dir, "liam@kestrel.test", "2028-04-06", "09:00", "11:00"),
      ),
      400,
    );
    const reactivate = await manager.patch(`/api/staff/${liamId}`, { data: { active: true } });
    expectJsonContent(reactivate, 200);
    liamDeactivated = false;
    expect((await listTimesheets(manager)).entries.length).toBe(baselineCount);

    // Manager list + filters.
    const all = await listTimesheets(manager);
    const allIds = (all.entries as Array<any>).map((entry) => Number(entry.id));
    expect(allIds).toEqual(
      expect.arrayContaining([Number(m1.id), Number(m2.id), Number(m3.id)]),
    );
    for (const entry of all.entries as Array<any>) {
      expect(typeof entry.employeeName).toBe("string");
      expect(entry.employeeName.length).toBeGreaterThan(0);
    }
    const byEmployee = await listTimesheets(manager, { employeeId: owenId });
    const byEmployeeIds = (byEmployee.entries as Array<any>).map((entry) => Number(entry.id));
    expect(byEmployeeIds).toEqual(expect.arrayContaining([Number(m1.id), Number(m3.id)]));
    expect(byEmployeeIds).not.toContain(Number(m2.id));
    const byLocation = await listTimesheets(manager, { locationId: tempLocationId });
    const byLocationIds = (byLocation.entries as Array<any>).map((entry) => Number(entry.id));
    expect(byLocationIds).toContain(Number(m2.id));
    expect(byLocationIds).not.toContain(Number(m1.id));
    const byStatus = await listTimesheets(manager, { status: "pending" });
    expect((byStatus.entries as Array<any>).every((entry) => entry.status === "pending")).toBe(true);
    const byWeek = await listTimesheets(manager, { weekStart: "2028-04-03" });
    expect((byWeek.entries as Array<any>).map((entry) => Number(entry.id))).toEqual(
      expect.arrayContaining([Number(m1.id), Number(m2.id), Number(m3.id)]),
    );
    const byDate = await listTimesheets(manager, { date: "2028-04-03" });
    const byDateIds = (byDate.entries as Array<any>).map((entry) => Number(entry.id));
    expect(byDateIds).toEqual(expect.arrayContaining([Number(m1.id), Number(m2.id)]));
    expect(byDateIds).not.toContain(Number(m3.id));
    const combined = await listTimesheets(manager, { employeeId: owenId, date: "2028-04-03" });
    expect((combined.entries as Array<any>).map((entry) => Number(entry.id))).toEqual([
      Number(m1.id),
    ]);
    expectJsonError(await manager.get("/api/timesheets?status=bogus"), 400);
    expectJsonError(await manager.get("/api/timesheets?weekStart=2028-04-04"), 400);
    expectJsonError(await manager.get("/api/timesheets?date=2028-13-40"), 400);
    expectJsonError(await manager.get("/api/timesheets?locationId=999999"), 400);
    expectJsonError(await manager.get("/api/timesheets?employeeId=999999"), 400);
    expect((await getTimesheetEntry(manager, m2.id)).id).toBe(Number(m2.id));

    // Manager edit recomputes payable and records audit editor/time.
    const editedM1 = await patchTimesheet(manager, m1.id, {
      breakMinutes: 45,
      notes: "AC22 manager edit",
    });
    expect(editedM1.status).toBe("pending");
    expect(Number(editedM1.payableMinutes)).toBe(435);
    expect(editedM1.notes).toBe("AC22 manager edit");
    expect(Number(editedM1.editedBy)).toBe(managerId);
    expect(editedM1.editedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(editedM1.editedAt)))).toBe(true);

    // Reject requires a non-empty reason.
    for (const badReason of ["", "   "]) {
      expectJsonError(await rejectTimesheetRaw(manager, m1.id, badReason), 400);
    }
    expectJsonError(
      await manager.post(`/api/timesheets/${m1.id}/reject`, { data: {} }),
      400,
    );
    expect((await getTimesheetEntry(manager, m1.id)).status).toBe("pending");

    const rejectedM1 = await rejectTimesheet(manager, m1.id, "Incorrect break");
    expect(rejectedM1.status).toBe("rejected");
    expect(rejectedM1.rejectionReason).toBe("Incorrect break");
    expect(Number(rejectedM1.rejectedBy)).toBe(managerId);
    expect(rejectedM1.rejectedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(rejectedM1.rejectedAt)))).toBe(true);
    expectJsonError(await approveTimesheetRaw(manager, m1.id), 409);
    expectJsonError(await rejectTimesheetRaw(manager, m1.id, "again"), 409);
    expect((await getTimesheetEntry(manager, m1.id)).status).toBe("rejected");

    // Employee notification for rejection includes the reason.
    const owenNoteRejected = (
      expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>
    ).find(
      (n) => n.type === "timesheet_rejected" && Number(n.entityId) === Number(m1.id),
    );
    expect(owenNoteRejected, "rejection must notify the owning employee").toBeTruthy();
    expect(owenNoteRejected.entityType).toBe("timesheet_entry");
    expect(String(owenNoteRejected.body)).toContain("Incorrect break");
    expect(String(owenNoteRejected.title).trim().length).toBeGreaterThan(0);

    // Rejected edit -> resubmit -> approve loop.
    const editedRejected = await patchTimesheet(manager, m1.id, {
      notes: "AC22 rejected edited",
      breakMinutes: 30,
    });
    expect(editedRejected.status).toBe("rejected");
    expect(editedRejected.rejectionReason).toBe("Incorrect break");
    expect(Number(editedRejected.payableMinutes)).toBe(450);
    const resubmittedM1 = await resubmitTimesheet(manager, m1.id);
    expect(resubmittedM1.status).toBe("pending");
    expect(resubmittedM1.rejectionReason).toBeNull();
    expect(resubmittedM1.resubmittedAt).toBeTruthy();
    const approvedM1 = await approveTimesheet(manager, m1.id);
    expect(approvedM1.status).toBe("approved");
    expect(Number(approvedM1.approvedBy)).toBe(managerId);
    expect(approvedM1.approvedByName).toBe("Maya Lin");
    expect(Number.isFinite(Date.parse(String(approvedM1.approvedAt)))).toBe(true);
    expectJsonError(await approveTimesheetRaw(manager, m1.id), 409);
    expectJsonError(await rejectTimesheetRaw(manager, m1.id, "late reject"), 409);
    expectJsonError(await resubmitTimesheetRaw(manager, m1.id), 409);
    const owenNoteApproved = (
      expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>
    ).find(
      (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(m1.id),
    );
    expect(owenNoteApproved, "approval must notify the owning employee").toBeTruthy();
    expect(owenNoteApproved.entityType).toBe("timesheet_entry");
    expect(String(owenNoteApproved.body).trim().length).toBeGreaterThan(0);

    // Employees cannot call manager review actions even on their own entries.
    const tessaOwn = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-04-06",
      "09:00",
      "11:00",
      { notes: "AC22 tessa employee forbidden" },
    );
    expectJsonError(await approveTimesheetRaw(tessa, tessaOwn.id), 403);
    expectJsonError(await rejectTimesheetRaw(tessa, tessaOwn.id, "self"), 403);
    expectJsonError(await reopenTimesheetRaw(tessa, tessaOwn.id), 403);
    expectJsonError(await bulkApproveRaw(tessa, [tessaOwn.id]), 403);
    expect((await getTimesheetEntry(manager, tessaOwn.id)).status).toBe("pending");

    // Bulk approve succeeds atomically and notifies each employee.
    const b1 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-04-10",
      "09:00",
      "11:00",
      { notes: "AC22 bulk owen" },
    );
    const b2 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-04-10",
      "09:00",
      "12:00",
      { notes: "AC22 bulk tessa" },
    );
    const bulk = await bulkApprove(manager, [b1.id, b2.id]);
    expect(Number(bulk.approvedCount)).toBe(2);
    const bulkEntries = bulk.entries as Array<any>;
    expect(bulkEntries.length).toBe(2);
    for (const entry of bulkEntries) {
      expect(entry.status).toBe("approved");
      expect(Number(entry.approvedBy)).toBe(managerId);
    }
    const owenBulkNote = (
      expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>
    ).find(
      (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(b1.id),
    );
    expect(owenBulkNote).toBeTruthy();
    const tessaBulkNote = (
      expectJsonContent(await tessa.get("/api/notifications"), 200).notifications as Array<any>
    ).find(
      (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(b2.id),
    );
    expect(tessaBulkNote).toBeTruthy();

    // Bulk approve is all-or-nothing: one non-pending entry blocks the whole batch.
    const b3 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-04-11",
      "09:00",
      "11:00",
      { notes: "AC22 bulk pending one" },
    );
    const b4 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-04-11",
      "09:00",
      "11:00",
      { notes: "AC22 bulk already approved" },
    );
    await approveTimesheet(manager, b4.id);
    expectJsonError(await bulkApproveRaw(manager, [b3.id, b4.id]), 409);
    const b3After = await getTimesheetEntry(manager, b3.id);
    expect(b3After.status).toBe("pending");
    expect(b3After.approvedBy).toBeNull();
    expect(
      (expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>).some(
        (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(b3.id),
      ),
    ).toBe(false);
    expectJsonError(await bulkApproveRaw(manager, []), 400);
    expectJsonError(await bulkApproveRaw(manager, "not-an-array"), 400);
    expectJsonError(await bulkApproveRaw(manager, [b3.id, b3.id]), 400);
    expectJsonError(await bulkApproveRaw(manager, [999_999]), 404);
    expect((await getTimesheetEntry(manager, b3.id)).status).toBe("pending");

    // Reopen approved entry not in a finalised pay run -> pending with cleared approval metadata.
    const reopened = await reopenTimesheet(manager, m1.id);
    expect(reopened.status).toBe("pending");
    expect(reopened.approvedBy).toBeNull();
    expect(reopened.approvedAt).toBeNull();
    expect(reopened.rejectionReason).toBeNull();
    expect(Number(reopened.editedBy)).toBe(managerId);
    expect(Number.isFinite(Date.parse(String(reopened.editedAt)))).toBe(true);
    expectJsonError(await reopenTimesheetRaw(manager, b3.id), 409);
    expectJsonError(await reopenTimesheetRaw(manager, 999_999), 404);

    // Reopen locked when pay_run_id is set (simulated finalised pay-run link).
    const locked = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-04-17",
      "09:00",
      "12:00",
      { notes: "AC22 locked entry" },
    );
    await approveTimesheet(manager, locked.id);
    setEntryPayRunId(locked.id, 777);
    const lockError = expectJsonError(await reopenTimesheetRaw(manager, locked.id), 409);
    expect(lockError).toMatch(/pay run|locked|finalis/i);
    const lockedAfter = await getTimesheetEntry(manager, locked.id);
    expect(lockedAfter.status).toBe("approved");
    expect(Number(lockedAfter.approvedBy)).toBe(managerId);
    expect(Number(lockedAfter.payRunId)).toBe(777);
    expectJsonError(await patchTimesheetRaw(manager, locked.id, { notes: "edit locked" }), 409);

    // Notifications are per-user: Tessa never sees Owen's approval/rejection entities.
    const tessaNotes = (
      expectJsonContent(await tessa.get("/api/notifications"), 200).notifications as Array<any>
    );
    expect(
      tessaNotes.some(
        (n) =>
          Number(n.entityId) === Number(m1.id) &&
          (n.type === "timesheet_approved" || n.type === "timesheet_rejected"),
      ),
    ).toBe(false);
  } finally {
    if (liamDeactivated) {
      try {
        const reactivate = await manager.patch(`/api/staff/${dir.staffId("liam@kestrel.test")}`, {
          data: { active: true },
        });
        expectJsonContent(reactivate, 200);
      } catch {
        // best-effort restore
      }
    }
    await cleanupPhase3(snapshot, { manager });
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-21 / AC-22 / AC-18 / AC-35 UI desktop: manager /timesheets filters, edit, approve, reject reason dialog, reopen lock, bulk approve and manual entry validation", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const snapshot = snapshotPhase3();
  const createdShiftIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const tempLocation = await createTemporaryLocation(manager, "AC22 UI Temp Location");
    tempLocationId = Number(tempLocation.id);
    const e1 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-05-01",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC22 UI E1 edit+approve" },
    );
    const e2 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-05-02",
      "10:00",
      "14:00",
      { breakMinutes: 0, notes: "AC22 UI E2 reject" },
    );
    const e3 = await createManualEntryFor(
      manager,
      dir,
      "tessa@kestrel.test",
      "2028-05-03",
      "09:00",
      "12:00",
      { breakMinutes: 0, notes: "AC22 UI E3 bulk" },
    );
    const e4 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-05-04",
      "13:00",
      "15:00",
      { breakMinutes: 0, notes: "AC22 UI E4 bulk" },
    );

    // Linked clock entry today for variance/late/early display in the manager list.
    const todayShift = await createTodayShift(manager, dir, "owen@kestrel.test", {
      startTime: "00:00",
      endTime: "23:59",
      breakMinutes: 0,
      notes: "AC22 UI linked shift",
    });
    createdShiftIds.push(todayShift.id);
    const session = await clockIn(owen, { shiftId: todayShift.id });
    const today = sydneyToday();
    setClockSessionStartedAt(session.id, localToUtcIso(today, "00:10"));
    const linkedEntry = (await clockOut(owen, {})).entry as Record<string, any>;
    expect(linkedEntry.isLate).toBe(true);

    await page.context().clearCookies();
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "desktop manager timesheets");

    const container = page.locator('[data-testid="manager-timesheets"]');
    await expect(container).toBeVisible();
    const filters = page.locator('[data-testid="timesheet-filters"]');
    await expect(filters).toBeVisible();
    const weekInput = filters.getByLabel(/^week of$/i);
    const employeeSelect = filters.getByLabel(/^employee$/i);
    const statusSelect = filters.getByLabel(/^status$/i);
    const locationSelect = filters.getByLabel(/^location$/i);
    await expect(weekInput).toBeVisible();
    await expect(employeeSelect).toBeVisible();
    await expect(statusSelect).toBeVisible();
    await expect(locationSelect).toBeVisible();
    await expect(filters.getByRole("button", { name: /^clear filters$/i })).toBeVisible();

    const linkedRow = container.locator(
      `[data-testid="manager-timesheet-entry"][data-entry-id="${linkedEntry.id}"]`,
    );
    await expect(linkedRow).toBeVisible();
    await expect(linkedRow.locator('[data-testid="entry-employee"]')).toContainText(/Owen Patel/);
    await expect(linkedRow.locator('[data-testid="entry-scheduled"]')).toContainText(/12:00\s*am/i);
    await expect(linkedRow.locator('[data-testid="entry-scheduled"]')).toContainText(/11:59\s*pm/i);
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

    // Filters apply immediately.
    const row = (id: number | string) =>
      container.locator(`[data-testid="manager-timesheet-entry"][data-entry-id="${id}"]`);
    await weekInput.fill("2028-05-01");
    await expect(row(e1.id)).toBeVisible();
    await expect(row(e2.id)).toBeVisible();
    await expect(row(e3.id)).toBeVisible();
    await expect(row(e4.id)).toBeVisible();
    await expect(linkedRow).toHaveCount(0);

    await employeeSelect.selectOption({ label: "Owen Patel" });
    await expect(row(e1.id)).toBeVisible();
    await expect(row(e4.id)).toBeVisible();
    await expect(row(e2.id)).toHaveCount(0);
    await expect(row(e3.id)).toHaveCount(0);
    await employeeSelect.selectOption({ label: "All employees" });
    await expect(row(e2.id)).toBeVisible();

    await statusSelect.selectOption({ label: "Pending" });
    await expect(row(e1.id)).toBeVisible();
    await statusSelect.selectOption({ label: "Approved" });
    await expect(row(e1.id)).toHaveCount(0);
    await statusSelect.selectOption({ label: "All statuses" });

    await locationSelect.selectOption({ label: tempLocation.name });
    await expect(row(e1.id)).toHaveCount(0);
    await locationSelect.selectOption({ label: "All locations" });

    await filters.getByRole("button", { name: /^clear filters$/i }).click();
    await expect(linkedRow).toBeVisible();
    await weekInput.fill("2028-05-01");
    await expect(row(e1.id)).toBeVisible();

    // Edit E1 via dialog.
    await row(e1.id).getByRole("button", { name: /^edit$/i }).click();
    const editDialog = page.getByRole("dialog", { name: /^edit timesheet entry$/i });
    await expect(editDialog).toBeVisible();
    await editDialog.getByLabel(/^end time$/i).fill("18:00");
    await editDialog.getByLabel(/unpaid break/i).fill("45");
    await editDialog.getByLabel(/^notes$/i).fill("AC22 UI E1 edited");
    await editDialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(editDialog).toBeHidden();
    await expect(row(e1.id).locator('[data-testid="entry-payable"]')).toHaveAttribute(
      "data-payable-minutes",
      "495",
    );
    await expect(row(e1.id).locator('[data-testid="entry-audit-meta"]')).toContainText(/Maya Lin/);
    await expect(row(e1.id).locator('[data-testid="entry-notes"]')).toContainText(
      "AC22 UI E1 edited",
    );
    const editedE1 = await getTimesheetEntry(manager, e1.id);
    expect(Number(editedE1.editedBy)).toBe(managerId);
    expect(Number(editedE1.payableMinutes)).toBe(495);

    // Approve E1 directly, notification to Owen.
    await row(e1.id).getByRole("button", { name: /^approve$/i }).click();
    await expect(row(e1.id)).toHaveAttribute("data-status", "approved");
    await expect(row(e1.id).locator('[data-testid="entry-approval-meta"]')).toContainText(
      /Maya Lin/,
    );
    const approvedE1 = await getTimesheetEntry(manager, e1.id);
    expect(approvedE1.status).toBe("approved");
    expect(Number(approvedE1.approvedBy)).toBe(managerId);
    expect(
      (expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>).some(
        (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(e1.id),
      ),
    ).toBe(true);

    // Reopen unlocked approved E1 -> pending, then approve again and lock in a pay run.
    await row(e1.id).getByRole("button", { name: /^reopen$/i }).click();
    await expect(row(e1.id)).toHaveAttribute("data-status", "pending");
    await expect(row(e1.id).locator('[data-testid="entry-approval-meta"]')).toHaveCount(0);
    const reopenedE1 = await getTimesheetEntry(manager, e1.id);
    expect(reopenedE1.status).toBe("pending");
    expect(reopenedE1.approvedBy).toBeNull();

    await approveTimesheet(manager, e1.id);
    setEntryPayRunId(e1.id, 9001);
    await page.reload();
    await expect(container).toBeVisible();
    await page.locator('[data-testid="timesheet-filters"]').getByLabel(/^week of$/i).fill("2028-05-01");
    await expect(row(e1.id)).toBeVisible();
    await expect(row(e1.id).locator('[data-testid="entry-locked"]')).toBeVisible();
    await expect(row(e1.id).getByRole("button", { name: /^reopen$/i })).toBeDisabled();

    // Reject E2 requires a reason; blank shows an in-dialog alert and changes nothing.
    await row(e2.id).getByRole("button", { name: /^reject$/i }).click();
    const rejectDialog = page.getByRole("dialog", { name: /^reject timesheet entry$/i });
    await expect(rejectDialog).toBeVisible();
    await rejectDialog.getByRole("button", { name: /^confirm rejection$/i }).click();
    await expect(rejectDialog).toBeVisible();
    await expect(rejectDialog.getByRole("alert")).toBeVisible();
    expect((await getTimesheetEntry(manager, e2.id)).status).toBe("pending");
    await rejectDialog.getByLabel(/rejection reason/i).fill("Missing break");
    await rejectDialog.getByRole("button", { name: /^confirm rejection$/i }).click();
    await expect(rejectDialog).toBeHidden();
    await expect(row(e2.id)).toHaveAttribute("data-status", "rejected");
    await expect(row(e2.id).locator('[data-testid="entry-rejection-reason"]')).toContainText(
      "Missing break",
    );
    const rejectedE2 = await getTimesheetEntry(manager, e2.id);
    expect(rejectedE2.status).toBe("rejected");
    expect(rejectedE2.rejectionReason).toBe("Missing break");
    expect(Number(rejectedE2.rejectedBy)).toBe(managerId);
    expect(
      (expectJsonContent(await tessa.get("/api/notifications"), 200).notifications as Array<any>).find(
        (n) => n.type === "timesheet_rejected" && Number(n.entityId) === Number(e2.id),
      ),
    ).toBeTruthy();

    // Bulk approve selected pending rows E3 + E4.
    const selectButton = container.getByRole("button", { name: /^approve selected$/i });
    await expect(selectButton).toBeDisabled();
    await container.getByRole("checkbox", { name: `Select entry ${e3.id}` }).check();
    await container.getByRole("checkbox", { name: `Select entry ${e4.id}` }).check();
    await expect(selectButton).toBeEnabled();
    await selectButton.click();
    await expect(row(e3.id)).toHaveAttribute("data-status", "approved");
    await expect(row(e4.id)).toHaveAttribute("data-status", "approved");
    await expect(selectButton).toBeDisabled();
    for (const entryId of [e3.id, e4.id]) {
      const approved = await getTimesheetEntry(manager, entryId);
      expect(approved.status).toBe("approved");
      expect(Number(approved.approvedBy)).toBe(managerId);
    }
    expect(
      (expectJsonContent(await tessa.get("/api/notifications"), 200).notifications as Array<any>).some(
        (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(e3.id),
      ),
    ).toBe(true);
    expect(
      (expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>).some(
        (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(e4.id),
      ),
    ).toBe(true);

    // Manual entry dialog validation keeps the dialog open; valid save creates a pending manual entry.
    await page.getByRole("button", { name: /^add manual entry$/i }).click();
    const manualDialog = page.getByRole("dialog", { name: /^add manual entry$/i });
    await expect(manualDialog).toBeVisible();
    await manualDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await manualDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
    await manualDialog.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
    await manualDialog.getByLabel(/^date$/i).fill("2028-05-08");
    await manualDialog.getByLabel(/^start time$/i).fill("10:00");
    await manualDialog.getByLabel(/^end time$/i).fill("09:00");
    await manualDialog.getByLabel(/unpaid break/i).fill("0");
    await manualDialog.getByLabel(/^notes$/i).fill("AC22 UI manual invalid");
    await manualDialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(manualDialog).toBeVisible();
    await expect(manualDialog.getByRole("alert")).toBeVisible();
    const beforeValid = await listTimesheets(manager, { weekStart: "2028-05-08" });
    expect(
      (beforeValid.entries as Array<any>).some((entry) => entry.notes === "AC22 UI manual invalid"),
    ).toBe(false);

    await manualDialog.getByLabel(/^end time$/i).fill("16:00");
    await manualDialog.getByLabel(/unpaid break/i).fill("30");
    await manualDialog.getByLabel(/^notes$/i).fill("AC22 UI manual created");
    await manualDialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(manualDialog).toBeHidden();

    const manualWeek = await listTimesheets(manager, { weekStart: "2028-05-08" });
    const createdManual = (manualWeek.entries as Array<any>).find(
      (entry) => entry.notes === "AC22 UI manual created",
    );
    expect(createdManual, "manual entry must be created via the dialog").toBeTruthy();
    expect(Number(createdManual.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(createdManual.status).toBe("pending");
    expect(createdManual.source).toBe("manual");
    expect(createdManual.workDate).toBe("2028-05-08");
    expect(createdManual.startedAt).toBe(localToUtcIso("2028-05-08", "10:00"));
    expect(createdManual.endedAt).toBe(localToUtcIso("2028-05-08", "16:00"));
    expect(Number(createdManual.breakMinutes)).toBe(30);
    expect(Number(createdManual.payableMinutes)).toBe(330);
    expect(Number(createdManual.createdBy)).toBe(managerId);
    expect(createdManual.createdByName).toBe("Maya Lin");

    await weekInput.fill("2028-05-08");
    await expect(row(createdManual.id)).toBeVisible();
    await expect(row(createdManual.id).locator('[data-testid="entry-employee"]')).toContainText(
      /Tessa Brooks/,
    );

    // Add manual entry dialog closes on Escape and restores focus to the trigger.
    const addTrigger = page.getByRole("button", { name: /^add manual entry$/i });
    await addTrigger.click();
    await expect(manualDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(manualDialog).toBeHidden();
    await expect(addTrigger).toBeFocused();
  } finally {
    await cleanupPhase3(snapshot, { shiftIds: createdShiftIds, manager });
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-22 / AC-35 UI mobile: manager /timesheets review actions, reject dialog and manual entry fit at 390px without overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const snapshot = snapshotPhase3();
  try {
    const managerId = dir.staffId("maya@kestrel.test");
    const p1 = await createManualEntryFor(
      manager,
      dir,
      "owen@kestrel.test",
      "2028-06-05",
      "09:00",
      "17:00",
      { breakMinutes: 30, notes: "AC22 mobile approve" },
    );

    await page.context().clearCookies();
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await page.goto("/timesheets");
    await expect(page.locator("h1").first()).toContainText(/timesheets/i);
    await expectNoHorizontalOverflow(page, "mobile manager timesheets");

    const container = page.locator('[data-testid="manager-timesheets"]');
    await expect(container).toBeVisible();
    const filters = page.locator('[data-testid="timesheet-filters"]');
    await filters.getByLabel(/^week of$/i).fill("2028-06-05");
    const row = (id: number | string) =>
      container.locator(`[data-testid="manager-timesheet-entry"][data-entry-id="${id}"]`);
    await expect(row(p1.id)).toBeVisible();

    const approveButton = row(p1.id).getByRole("button", { name: /^approve$/i });
    const approveBox = await approveButton.boundingBox();
    expect(approveBox!.height, "mobile Approve touch target must be >= 40px").toBeGreaterThanOrEqual(
      40,
    );
    await approveButton.click();
    await expect(row(p1.id)).toHaveAttribute("data-status", "approved");
    const approvedP1 = await getTimesheetEntry(manager, p1.id);
    expect(approvedP1.status).toBe("approved");
    expect(Number(approvedP1.approvedBy)).toBe(managerId);
    expect(
      (expectJsonContent(await owen.get("/api/notifications"), 200).notifications as Array<any>).some(
        (n) => n.type === "timesheet_approved" && Number(n.entityId) === Number(p1.id),
      ),
    ).toBe(true);

    // Add manual entry on mobile; dialog fits 390px and saves.
    await page.getByRole("button", { name: /^add manual entry$/i }).click();
    const manualDialog = page.getByRole("dialog", { name: /^add manual entry$/i });
    await expect(manualDialog).toBeVisible();
    const manualBox = await manualDialog.boundingBox();
    expect(manualBox).toBeTruthy();
    expect(manualBox!.x).toBeGreaterThanOrEqual(-1);
    expect(manualBox!.x + manualBox!.width).toBeLessThanOrEqual(391);
    await expectNoHorizontalOverflow(page, "mobile manager manual entry dialog");
    await manualDialog.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await manualDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
    await manualDialog.getByLabel(/^area$/i).selectOption({ label: "Guest Experience" });
    await manualDialog.getByLabel(/^date$/i).fill("2028-06-06");
    await manualDialog.getByLabel(/^start time$/i).fill("09:00");
    await manualDialog.getByLabel(/^end time$/i).fill("13:00");
    await manualDialog.getByLabel(/unpaid break/i).fill("0");
    await manualDialog.getByLabel(/^notes$/i).fill("AC22 mobile manual");
    await manualDialog.getByRole("button", { name: /^save entry$/i }).click();
    await expect(manualDialog).toBeHidden();

    const weekList = await listTimesheets(manager, { weekStart: "2028-06-05" });
    const createdManual = (weekList.entries as Array<any>).find(
      (entry) => entry.notes === "AC22 mobile manual",
    );
    expect(createdManual).toBeTruthy();
    expect(Number(createdManual.payableMinutes)).toBe(240);
    expect(Number(createdManual.createdBy)).toBe(managerId);
    await expect(row(createdManual.id)).toBeVisible();

    // Reject dialog fits 390px; Escape closes without change; valid reason updates row.
    const rejectButton = row(createdManual.id).getByRole("button", { name: /^reject$/i });
    const rejectBox = await rejectButton.boundingBox();
    expect(rejectBox!.height, "mobile Reject touch target must be >= 40px").toBeGreaterThanOrEqual(
      40,
    );
    await rejectButton.click();
    const rejectDialog = page.getByRole("dialog", { name: /^reject timesheet entry$/i });
    await expect(rejectDialog).toBeVisible();
    const rejectDialogBox = await rejectDialog.boundingBox();
    expect(rejectDialogBox).toBeTruthy();
    expect(rejectDialogBox!.x).toBeGreaterThanOrEqual(-1);
    expect(rejectDialogBox!.x + rejectDialogBox!.width).toBeLessThanOrEqual(391);
    await page.keyboard.press("Escape");
    await expect(rejectDialog).toBeHidden();
    expect((await getTimesheetEntry(manager, createdManual.id)).status).toBe("pending");

    await rejectButton.click();
    await expect(rejectDialog).toBeVisible();
    await rejectDialog.getByLabel(/rejection reason/i).fill("Mobile reason");
    await rejectDialog.getByRole("button", { name: /^confirm rejection$/i }).click();
    await expect(rejectDialog).toBeHidden();
    await expect(row(createdManual.id)).toHaveAttribute("data-status", "rejected");
    await expect(row(createdManual.id).locator('[data-testid="entry-rejection-reason"]')).toContainText(
      "Mobile reason",
    );
    const rejectedManual = await getTimesheetEntry(manager, createdManual.id);
    expect(rejectedManual.status).toBe("rejected");
    expect(rejectedManual.rejectionReason).toBe("Mobile reason");
    await expectNoHorizontalOverflow(page, "mobile manager timesheets after actions");
  } finally {
    await cleanupPhase3(snapshot, { manager });
  }
});
