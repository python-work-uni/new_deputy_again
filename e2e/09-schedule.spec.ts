/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  addDays,
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  createShiftRaw,
  deleteTimesheetEntry,
  employeeClient,
  getNotifications,
  gotoWithQuery,
  insertDraftShiftInDb,
  insertLinkedTimesheetEntry,
  loadDirectory,
  managerClient,
  putAvailability,
  resetAvailability,
  sydneyToday,
  timesheetRowsForShift,
  weekStartOf,
} from "./support/phase2";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-9, AC-10, AC-11: manager Week-by-Area schedule UI (desktop + mobile),
// shift dialog CRUD/draft/publish/duplicate/delete, conflict/warning feedback.

test("AC-9: manager Week-by-Area schedule shows Mon-Sun grid, navigation, location switcher, search, area bands, open shifts and legend", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-03-01";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "AC9 Temporary Location");
    tempLocationId = Number(tempLocation.id);
    const locationNq = tempLocationId;
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-03-01",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "AC9 Owen morning",
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdIds.push(owenShift.id);
    const tessaDraft = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-03-02",
      startTime: "10:00",
      endTime: "16:00",
      breakMinutes: 0,
      notes: "AC9 Tessa draft",
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    createdIds.push(tessaDraft.id);
    const openShift = await createShift(manager, dir, null, {
      date: "2027-03-03",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      notes: "AC9 open shift",
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
    });
    createdIds.push(openShift.id);
    const northShift = await createShift(manager, dir, "sora@kestrel.test", {
      date: "2027-03-04",
      startTime: "12:00",
      endTime: "16:00",
      breakMinutes: 0,
      notes: "AC9 temporary location shift",
      locationId: locationNq,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
    });
    createdIds.push(northShift.id);

    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    await expect(page.locator("h1").first()).toContainText(/schedule/i);

    // Mon-Sun day columns with dates in the viewed week.
    const dayColumns = page.locator('[data-testid="day-column"]');
    await expect(dayColumns).toHaveCount(7);
    for (let offset = 0; offset < 7; offset += 1) {
      await expect(page.locator(`[data-testid="day-column"][data-date="${addDays(weekStart, offset)}"]`)).toBeVisible();
    }

    // Area bands with colour pills for each seeded area; shift blocks grouped inside their area band.
    for (const area of dir.areas) {
      const band = page.locator(`[data-testid="area-band"][data-area-id="${area.id}"]`);
      await expect(band, `area band for ${area.name}`).toBeVisible();
      await expect(band).toContainText(String(area.name));
    }
    const owenBlock = page.locator(`[data-testid="shift-block"][data-shift-id="${owenShift.id}"]`);
    await expect(owenBlock).toBeVisible();
    await expect(owenBlock).toHaveAttribute("data-date", "2027-03-01");
    await expect(owenBlock).toHaveAttribute("data-status", "published");
    await expect(owenBlock).toHaveAttribute("data-open", "false");
    await expect(owenBlock).toContainText(/Owen/i);
    await expect(
      page.locator(
        `[data-testid="area-band"][data-area-id="${dir.areaId("Manager/Supervisor")}"] [data-testid="shift-block"][data-shift-id="${owenShift.id}"]`,
      ),
    ).toBeVisible();
    const tessaBlock = page.locator(`[data-testid="shift-block"][data-shift-id="${tessaDraft.id}"]`);
    await expect(tessaBlock).toBeVisible();
    await expect(tessaBlock).toHaveAttribute("data-status", "draft");

    // Open shifts section.
    await expect(page.getByRole("heading", { name: /open shifts/i })).toBeVisible();
    const openCard = page.locator(`[data-testid="open-shift"][data-shift-id="${openShift.id}"]`);
    await expect(openCard).toBeVisible();
    await expect(openCard).toContainText(/Open/i);

    // Legend labels and numeric data-count attributes.
    for (const [key, label] of [
      ["empty", /empty/i],
      ["published", /published/i],
      ["draft", /draft/i],
      ["open", /open/i],
      ["warning", /warning/i],
      ["leave", /leave/i],
      ["unavailable", /unavailable/i],
    ] as const) {
      const item = page.locator(`[data-testid="legend-item"][data-key="${key}"]`);
      await expect(item, `legend item ${key}`).toBeVisible();
      await expect(item).toContainText(label);
      await expect(item).toHaveAttribute("data-count", /^\d+$/);
    }
    expect(Number(await page.locator('[data-testid="legend-item"][data-key="draft"]').getAttribute("data-count"))).toBeGreaterThanOrEqual(1);
    expect(Number(await page.locator('[data-testid="legend-item"][data-key="open"]').getAttribute("data-count"))).toBeGreaterThanOrEqual(1);

    // Employee search/filter narrows visible shift blocks and clearing restores.
    const search = page.locator('[data-testid="schedule-toolbar"]').getByLabel(/search employees/i);
    await expect(search).toBeVisible();
    await search.fill("Owen");
    await expect(owenBlock).toBeVisible();
    await expect(tessaBlock).toBeHidden();
    await search.fill("");
    await expect(tessaBlock).toBeVisible();

    // Location switcher filters the grid.
    const locationSelect = page.locator('[data-testid="schedule-toolbar"]').getByLabel(/^location$/i);
    await expect(locationSelect).toBeVisible();
    await locationSelect.selectOption({ label: tempLocation.name });
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${northShift.id}"]`)).toBeVisible();
    await expect(owenBlock).toBeHidden();
    await locationSelect.selectOption({ label: "Digipark Sydney" });
    await expect(owenBlock).toBeVisible();

    // Next/Previous/Today navigation updates the displayed week.
    await page.getByRole("button", { name: /^next week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${addDays(weekStart, 7)}"]`)).toBeVisible();
    await page.getByRole("button", { name: /^previous week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${weekStart}"]`)).toBeVisible();
    await page.getByRole("button", { name: /^today$/i }).click();
    const currentWeek = weekStartOf(sydneyToday());
    await expect(page.locator(`[data-testid="day-column"][data-date="${currentWeek}"]`)).toBeVisible();

    // Reload persistence of created shift and week query.
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    await page.reload();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${owenShift.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${tessaDraft.id}"]`)).toBeVisible();
  } finally {
    await cleanupShifts(manager, createdIds);
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-10: manager shift create/edit/duplicate/delete, draft publish/unpublish, publish-all and reload persistence", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const employee = await (await import("./support/phase2")).employeeClient("owen@kestrel.test");
  const weekStart = "2027-03-15";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });

    // Create a draft via the UI.
    await page.getByRole("button", { name: /^add shift$/i }).click();
    const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    await addDialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    await addDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
    await addDialog.getByLabel(/^area$/i).selectOption({ label: "Manager/Supervisor" });
    await addDialog.getByLabel(/^date$/i).fill("2027-03-15");
    await addDialog.getByLabel(/^start time$/i).fill("09:00");
    await addDialog.getByLabel(/^end time$/i).fill("17:00");
    await addDialog.getByLabel(/unpaid break/i).fill("30");
    await addDialog.getByLabel(/^notes$/i).fill("E2E draft shift");
    await addDialog.getByLabel(/^status$/i).selectOption({ label: "Draft" });
    await addDialog.getByRole("button", { name: /^save shift$/i }).click();
    await expect(addDialog).toBeHidden();

    const draftBlock = page.locator('[data-testid="shift-block"][data-date="2027-03-15"]').first();
    await expect(draftBlock).toBeVisible();
    await expect(draftBlock).toHaveAttribute("data-status", "draft");
    await expect(draftBlock).toContainText(/Owen/i);
    const shiftId = Number(await draftBlock.getAttribute("data-shift-id"));
    expect(Number.isFinite(shiftId)).toBe(true);
    createdIds.push(shiftId);

    // Persist across reload.
    await page.reload();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${shiftId}"]`)).toBeVisible();

    // Draft is manager-only: never exposed to employees through API.
    const draftRes = await manager.get(`/api/shifts/${shiftId}`);
    expect(draftRes.status, draftRes.text).toBe(200);
    expect(expectJsonContent(draftRes, 200).shift.status).toBe("draft");
    expectJsonError(await employee.get(`/api/shifts/${shiftId}`), 404);
    const employeeSchedule = expectJsonContent(
      await employee.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect((employeeSchedule.shifts as Array<any>).some((s) => Number(s.id) === shiftId)).toBe(false);
    const employeeCalendar = expectJsonContent(await employee.get(`/api/calendar?weekStart=${weekStart}`), 200);
    expect((employeeCalendar.shifts as Array<any>).some((s) => Number(s.id) === shiftId)).toBe(false);

    // Edit the draft.
    const block = page.locator(`[data-testid="shift-block"][data-shift-id="${shiftId}"]`);
    await block.getByRole("button", { name: /^edit$/i }).click();
    const editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
    await expect(editDialog).toBeVisible();
    await editDialog.getByLabel(/^end time$/i).fill("18:00");
    await editDialog.getByLabel(/^notes$/i).fill("E2E draft edited");
    await editDialog.getByRole("button", { name: /^save shift$/i }).click();
    await expect(editDialog).toBeHidden();
    const edited = expectJsonContent(await manager.get(`/api/shifts/${shiftId}`), 200).shift;
    expect(edited.endTime).toBe("18:00");
    expect(edited.notes).toBe("E2E draft edited");

    // Publish one shift, then unpublish it.
    await block.getByRole("button", { name: /^edit$/i }).click();
    await expect(page.getByRole("dialog", { name: /^edit shift$/i })).toBeVisible();
    await page.getByRole("dialog", { name: /^edit shift$/i }).getByRole("button", { name: /^publish$/i }).click();
    await expect(page.getByRole("dialog", { name: /^edit shift$/i })).toBeHidden();
    await expect(block).toHaveAttribute("data-status", "published");
    expectJsonContent(await employee.get(`/api/shifts/${shiftId}`), 200);

    await block.getByRole("button", { name: /^edit$/i }).click();
    await page.getByRole("dialog", { name: /^edit shift$/i }).getByRole("button", { name: /^unpublish$/i }).click();
    await expect(page.getByRole("dialog", { name: /^edit shift$/i })).toBeHidden();
    await expect(block).toHaveAttribute("data-status", "draft");
    expectJsonError(await employee.get(`/api/shifts/${shiftId}`), 404);

    // Duplicate to a valid (non-conflicting) slot via the API; default status is draft.
    const duplicateRes = await manager.post(`/api/shifts/${shiftId}/duplicate`, {
      data: { date: "2027-03-16", startTime: "09:00", endTime: "18:00" },
    });
    expect(duplicateRes.status, duplicateRes.text).toBe(201);
    const duplicateBody = expectJsonContent(duplicateRes, 201);
    const duplicateId = Number(duplicateBody.shift.id);
    createdIds.push(duplicateId);
    expect(duplicateBody.shift.status).toBe("draft");
    expect(duplicateBody.shift.date).toBe("2027-03-16");
    expect(Number(duplicateBody.shift.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(Array.isArray(duplicateBody.warnings)).toBe(true);

    // Add a second non-overlapping draft in the same week/location for publish-all.
    const tessaDraft = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-03-17",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      notes: "E2E publish-all sibling",
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
    });
    createdIds.push(tessaDraft.id);

    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const publishIds = [shiftId, duplicateId, Number(tessaDraft.id)];
    for (const id of publishIds) {
      await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${id}"]`)).toBeVisible();
    }
    await page.getByRole("button", { name: /^publish all drafts$/i }).click();
    for (const id of publishIds) {
      await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${id}"]`)).toHaveAttribute(
        "data-status",
        "published",
      );
      const published = expectJsonContent(await manager.get(`/api/shifts/${id}`), 200).shift;
      expect(published.status).toBe("published");
    }
    expectJsonContent(await employee.get(`/api/shifts/${duplicateId}`), 200);

    // Delete the duplicate via the edit dialog.
    await page.locator(`[data-testid="shift-block"][data-shift-id="${duplicateId}"]`).getByRole("button", { name: /^edit$/i }).click();
    const deleteDialog = page.getByRole("dialog", { name: /^edit shift$/i });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${duplicateId}"]`)).toHaveCount(0);
    expectJsonError(await manager.get(`/api/shifts/${duplicateId}`), 404);
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-10: published shift delete is blocked once a linked timesheet entry exists", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const shift = await createShift(manager, dir, "owen@kestrel.test", {
    date: "2027-03-29",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    notes: "AC10 linked timesheet guard",
    locationId: dir.locationId("Digipark Sydney"),
    status: "published",
  });
  const { insertLinkedTimesheetEntry, deleteTimesheetEntry } = await import("./support/phase2");
  let entryId: number | null = null;
  try {
    entryId = insertLinkedTimesheetEntry(dir.staffId("owen@kestrel.test"), shift.id);
    const blocked = await manager.delete(`/api/shifts/${shift.id}`);
    expectJsonError(blocked, 409);
    expect(expectJsonContent(await manager.get(`/api/shifts/${shift.id}`), 200).shift.employeeId).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    deleteTimesheetEntry(entryId);
    entryId = null;
    const deleted = await manager.delete(`/api/shifts/${shift.id}`);
    expect([200, 204]).toContain(deleted.status);
    expectJsonError(await manager.get(`/api/shifts/${shift.id}`), 404);
  } finally {
    if (entryId !== null) deleteTimesheetEntry(entryId);
    await cleanupShifts(manager, [shift.id]);
  }
});

test("AC-11 UI: availability warning is visible on the shift and in legend counts; hard conflict is rejected in the dialog", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await (await import("./support/phase2")).employeeClient("owen@kestrel.test");
  const weekStart = "2027-04-19";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    const put = await putAvailability(owen, { monday: { available: true, startTime: "09:00", endTime: "17:00" } });
    expect(put.status, put.text).toBe(200);

    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });

    await page.getByRole("button", { name: /^add shift$/i }).click();
    const dialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    await dialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
    await dialog.getByLabel(/^area$/i).selectOption({ label: "Manager/Supervisor" });
    await dialog.getByLabel(/^date$/i).fill("2027-04-19");
    await dialog.getByLabel(/^start time$/i).fill("18:00");
    await dialog.getByLabel(/^end time$/i).fill("22:00");
    await dialog.getByLabel(/unpaid break/i).fill("0");
    await dialog.getByLabel(/^status$/i).selectOption({ label: "Published" });
    await dialog.getByRole("button", { name: /^save shift$/i }).click();
    await expect(dialog).toBeHidden();

    const warningBlock = page.locator('[data-testid="shift-block"][data-date="2027-04-19"]').first();
    await expect(warningBlock).toBeVisible();
    const warningShiftId = await warningBlock.getAttribute("data-shift-id");
    if (warningShiftId) createdIds.push(Number(warningShiftId));
    await expect(warningBlock).toHaveAttribute("data-warning", "true");
    await expect(warningBlock.locator('[data-testid="shift-warning"]').first()).toBeVisible();
    await expect(warningBlock).toContainText(/warning/i);
    const warningLegend = page.locator('[data-testid="legend-item"][data-key="warning"]');
    expect(Number(await warningLegend.getAttribute("data-count"))).toBeGreaterThanOrEqual(1);

    // Overlapping assignment is rejected with a clear in-dialog alert.
    await page.getByRole("button", { name: /^add shift$/i }).click();
    const conflictDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(conflictDialog).toBeVisible();
    await conflictDialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    await conflictDialog.getByLabel(/^location$/i).selectOption({ label: "Digipark Sydney" });
    await conflictDialog.getByLabel(/^area$/i).selectOption({ label: "Manager/Supervisor" });
    await conflictDialog.getByLabel(/^date$/i).fill("2027-04-19");
    await conflictDialog.getByLabel(/^start time$/i).fill("19:00");
    await conflictDialog.getByLabel(/^end time$/i).fill("20:00");
    await conflictDialog.getByLabel(/unpaid break/i).fill("0");
    await conflictDialog.getByLabel(/^status$/i).selectOption({ label: "Published" });
    await conflictDialog.getByRole("button", { name: /^save shift$/i }).click();
    const alert = conflictDialog.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/overlap|conflict/i);
    await expect(conflictDialog).toBeVisible();
    await conflictDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(conflictDialog).toBeHidden();
    await expect(page.locator('[data-testid="shift-block"][data-date="2027-04-19"]')).toHaveCount(1);
  } finally {
    await resetAvailability(owen);
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-9 mobile: manager Deputy schedule day list works at 390px without overflow and dialog closes on Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-03-08";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    const shift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-03-08",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
    });
    createdIds.push(shift.id);

    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    await expect(page.locator('[data-testid="deputy-topbar"]')).toBeVisible();
    const mobile = page.locator('[data-testid="mobile-schedule"]');
    await expect(mobile).toBeVisible();
    await expect(mobile).toHaveClass(/hl-dep-schedule/);
    await expectNoHorizontalOverflow(page, "mobile manager schedule");

    const dateLabel = mobile.locator(".hl-dep-datebar-label");
    await expect(dateLabel).toContainText(/8 Mar/i);
    await expect(mobile.getByRole("button", { name: /^previous day$/i })).toBeVisible();
    await expect(mobile.getByRole("button", { name: /^next day$/i })).toBeVisible();
    const dayRow = mobile.locator(`[data-testid="mobile-shift"][data-shift-id="${shift.id}"]`);
    await expect(dayRow).toBeVisible();
    await expect(dayRow).toContainText(/Owen/i);
    await expect(dayRow).toContainText(/Manager\/Supervisor/i);
    await dateLabel.click();
    const monthCalendar = page.locator('[data-testid="deputy-month-calendar"]');
    await expect(monthCalendar).toBeVisible();
    await monthCalendar.locator('[data-date="2027-03-08"]').click();
    await expect(monthCalendar).toBeHidden();
    await expect(dayRow).toBeVisible();

    const trigger = page.getByRole("button", { name: /^add shift$/i });
    await expect(trigger).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(dialog).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile shift dialog");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-10/AC-11 API: validation, overlap/leave conflicts and schedule visibility rules", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await (await import("./support/phase2")).employeeClient("owen@kestrel.test");
  const tessa = await (await import("./support/phase2")).employeeClient("tessa@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const weekStart = "2027-04-05";
  const createdShifts: Array<number | string> = [];
  let leaveId: number | null = null;
  let owenTouched = false;
  let tessaTouched = false;
  try {
    const base = {
      employeeId: dir.staffId("owen@kestrel.test"),
      locationId: locationKp,
      areaId: floorLead,
      date: "2027-04-05",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "AC11 validation",
      status: "published",
    };

    for (const [label, patch] of [
      ["equal start/end", { startTime: "09:00", endTime: "09:00", breakMinutes: 0 }],
      ["break equal to span", { startTime: "09:00", endTime: "17:00", breakMinutes: 480 }],
      ["negative break", { startTime: "09:00", endTime: "17:00", breakMinutes: -1 }],
      ["unknown location", { locationId: 999999 }],
      ["unknown area", { areaId: 999999 }],
    ] as const) {
      const res = await manager.post("/api/shifts", { data: { ...base, ...patch } });
      expectJsonError(res, 400);
      expect(res.json()?.error ?? "", label).toBeTruthy();
    }
    const baseline = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect((baseline.shifts as Array<any>).some((s) => s.notes === "AC11 validation")).toBe(false);

    // Cross-midnight valid; overlap on the next morning rejected; adjacent is allowed.
    const night = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-04-05",
      startTime: "22:00",
      endTime: "06:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 cross-midnight",
      status: "published",
    });
    createdShifts.push(night.id);
    expect(Number(night.durationMinutes)).toBe(450);
    const overlapNight = await createShiftRaw(manager, dir, "owen@kestrel.test", {
      date: "2027-04-06",
      startTime: "05:00",
      endTime: "09:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 overlap night",
      status: "published",
    });
    expectJsonError(overlapNight.res, 409);
    expect(String(overlapNight.res.json()?.error ?? "")).toMatch(/overlap|conflict/i);

    const dayShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-04-07",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 day",
      status: "published",
    });
    createdShifts.push(dayShift.id);
    const overlapDay = await createShiftRaw(manager, dir, "owen@kestrel.test", {
      date: "2027-04-07",
      startTime: "12:00",
      endTime: "20:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 overlap day",
      status: "published",
    });
    expectJsonError(overlapDay.res, 409);
    expect(String(overlapDay.res.json()?.error ?? "")).toMatch(/overlap|conflict/i);
    const adjacent = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-04-07",
      startTime: "17:00",
      endTime: "21:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 adjacent",
      status: "published",
    });
    createdShifts.push(adjacent.id);

    // Approved leave blocks shift assignment.
    const leaveRes = await tessa.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-04-06",
        endDate: "2027-04-08",
        reason: "AC11 leave block",
      },
    });
    expect(leaveRes.status, leaveRes.text).toBe(201);
    leaveId = Number(expectJsonContent(leaveRes, 201).request.id);
    tessaTouched = true;
    const approveRes = await manager.post(`/api/leave/${leaveId}/approve`, { data: { note: "Approved for AC11" } });
    expect(approveRes.status, approveRes.text).toBe(200);
    const leaveConflict = await createShiftRaw(manager, dir, "tessa@kestrel.test", {
      date: "2027-04-07",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC11 leave conflict",
      status: "published",
    });
    expectJsonError(leaveConflict.res, 409);
    expect(String(leaveConflict.res.json()?.error ?? "")).toMatch(/leave/i);

    // Availability mismatch saves with non-blocking warnings (weekly + date block).
    const put = await putAvailability(owen, { monday: { available: true, startTime: "09:00", endTime: "17:00" } });
    expect(put.status, put.text).toBe(200);
    owenTouched = true;
    const warningRes = await createShiftRaw(manager, dir, "owen@kestrel.test", {
      date: "2027-04-12",
      startTime: "18:00",
      endTime: "22:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 availability warning",
      status: "published",
    });
    expect(warningRes.res.status, warningRes.res.text).toBe(201);
    const warningBody = expectJsonContent(warningRes.res, 201);
    createdShifts.push(warningBody.shift.id);
    expect(Array.isArray(warningBody.warnings)).toBe(true);
    expect(warningBody.warnings.length).toBeGreaterThan(0);
    expect(
      warningBody.warnings.some((w: any) => w.code === "availability" && typeof w.message === "string" && w.message.length > 0),
    ).toBe(true);
    expect((warningBody.shift.warnings as Array<any>).length).toBeGreaterThan(0);
    const warningGet = expectJsonContent(await manager.get(`/api/shifts/${warningBody.shift.id}`), 200);
    expect((warningGet.warnings as Array<any>).length).toBeGreaterThan(0);

    const block = await addDateBlockFor(owen, "2027-04-13");
    const dateBlockWarning = await createShiftRaw(manager, dir, "owen@kestrel.test", {
      date: "2027-04-13",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 unavailable date",
      status: "published",
    });
    expect(dateBlockWarning.res.status, dateBlockWarning.res.text).toBe(201);
    const dateWarningBody = expectJsonContent(dateBlockWarning.res, 201);
    createdShifts.push(dateWarningBody.shift.id);
    expect(
      (dateWarningBody.warnings as Array<any>).some((w) => w.code === "unavailable_date"),
    ).toBe(true);
    expect(block.id).toBeTruthy();

    // DST-aware startAt/endAt for a Sydney DST-start date.
    const dstShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2026-10-04",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 DST",
      status: "published",
    });
    createdShifts.push(dstShift.id);
    expect(dstShift.startAt).toBe("2026-10-03T22:00:00.000Z");
    expect(dstShift.endAt).toBe("2026-10-04T06:00:00.000Z");

    // Employee schedule API never exposes drafts; manager sees them.
    const draft = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-04-14",
      startTime: "09:00",
      endTime: "12:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC11 hidden draft",
      status: "draft",
    });
    createdShifts.push(draft.id);
    const managerSchedule = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect((managerSchedule.shifts as Array<any>).some((s) => Number(s.id) === Number(draft.id))).toBe(true);
    const employeeSchedule = expectJsonContent(
      await owen.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect((employeeSchedule.shifts as Array<any>).some((s) => s.status === "draft")).toBe(false);
    expect((employeeSchedule.shifts as Array<any>).some((s) => Number(s.id) === Number(draft.id))).toBe(false);
    expectJsonError(await owen.get(`/api/shifts/${draft.id}`), 404);
    expectJsonError(await owen.post("/api/shifts", { data: base }), 403);
    
    // Notifications generated for publish/change/cancel of an assigned shift.
    const notifiedShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-04-15",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC18 publish notify",
      status: "published",
    });
    createdShifts.push(notifiedShift.id);
    const patchRes = await manager.patch(`/api/shifts/${notifiedShift.id}`, {
      data: { endTime: "14:00" },
    });
    expect(patchRes.status, patchRes.text).toBe(200);
    const cancelRes = await manager.delete(`/api/shifts/${notifiedShift.id}`);
    expect([200, 204]).toContain(cancelRes.status);
    const notifications = await owen.get("/api/notifications");
    expect(notifications.status, notifications.text).toBe(200);
    const types = (expectJsonContent(notifications, 200).notifications as Array<any>).map((n) => n.type);
    expect(types).toEqual(expect.arrayContaining(["shift_published", "shift_changed", "shift_cancelled"]));
  } finally {
    if (owenTouched) await resetAvailability(owen);
    if (tessaTouched && leaveId !== null) {
      try {
        await tessa.post(`/api/leave/${leaveId}/cancel`, { data: {} });
      } catch {
        // cleanup best-effort
      }
    }
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-11 regression: duplicate enforces overlap/leave conflicts and checks published copies", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const weekStart = "2027-05-03";
  const sourceNotes = "AC11 regression duplicate source";
  const createdShifts: Array<number | string> = [];
  let leaveId: number | null = null;
  let owenTouched = false;
  try {
    const source = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-03",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: sourceNotes,
      status: "published",
    });
    createdShifts.push(source.id);
    const put = await putAvailability(owen, {
      monday: { available: true, startTime: "09:00", endTime: "17:00" },
      tuesday: { available: false },
      wednesday: { available: false },
      thursday: { available: false },
      friday: { available: false },
      saturday: { available: false },
      sunday: { available: false },
    });
    expect(put.status, put.text).toBe(200);
    owenTouched = true;

    const leaveRes = await owen.post("/api/leave", {
      data: {
        type: "annual",
        startDate: "2027-05-06",
        endDate: "2027-05-06",
        reason: "AC11 duplicate leave block",
      },
    });
    expect(leaveRes.status, leaveRes.text).toBe(201);
    leaveId = Number(expectJsonContent(leaveRes, 201).request.id);
    const approveRes = await manager.post(`/api/leave/${leaveId}/approve`, {
      data: { note: "Approved AC11 duplicate leave" },
    });
    expect(approveRes.status, approveRes.text).toBe(200);

    const sourceRowsInSchedule = async (): Promise<number> => {
      const schedule = expectJsonContent(
        await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
        200,
      );
      return (schedule.shifts as Array<any>).filter(
        (s) =>
          Number(s.id) === Number(source.id) ||
          (s.date === "2027-05-03" &&
            Number(s.employeeId) === dir.staffId("owen@kestrel.test") &&
            s.notes === sourceNotes),
      ).length;
    };
    expect(await sourceRowsInSchedule(), "only the source shift exists initially").toBe(1);

    for (const [label, overrides] of [
      ["same-slot default draft", {}],
      ["same-slot explicit published", { status: "published" }],
      ["partial overlap", { startTime: "12:00", endTime: "20:00" }],
    ] as const) {
      const res = await manager.post(`/api/shifts/${source.id}/duplicate`, { data: overrides });
      if (res.status === 201) {
        const leakedId = Number(res.json()?.shift?.id);
        if (Number.isFinite(leakedId)) createdShifts.push(leakedId);
      }
      const err = expectJsonError(res, 409);
      expect(err, label).toMatch(/overlap|conflict/i);
      expect(await sourceRowsInSchedule(), `${label}: no extra row created`).toBe(1);
    }

    const sourceAfter = expectJsonContent(await manager.get(`/api/shifts/${source.id}`), 200).shift;
    expect(sourceAfter.date).toBe("2027-05-03");
    expect(sourceAfter.startTime).toBe("09:00");
    expect(sourceAfter.endTime).toBe("17:00");
    expect(sourceAfter.notes).toBe(sourceNotes);
    expect(sourceAfter.status).toBe("published");
    expect(Number(sourceAfter.employeeId)).toBe(dir.staffId("owen@kestrel.test"));

    const leaveDup = await manager.post(`/api/shifts/${source.id}/duplicate`, {
      data: { date: "2027-05-06" },
    });
    if (leaveDup.status === 201) {
      const leakedId = Number(leaveDup.json()?.shift?.id);
      if (Number.isFinite(leakedId)) createdShifts.push(leakedId);
    }
    const leaveErr = expectJsonError(leaveDup, 409);
    expect(leaveErr).toMatch(/leave/i);
    expect(await sourceRowsInSchedule(), "leave conflict creates no extra row").toBe(1);
    const leaveSchedule = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect(
      (leaveSchedule.shifts as Array<any>).some(
        (s) =>
          s.date === "2027-05-06" &&
          Number(s.employeeId) === dir.staffId("owen@kestrel.test"),
      ),
    ).toBe(false);

    // Valid draft duplicate to a non-conflicting slot; availability mismatch warns only.
    const validDraftRes = await manager.post(`/api/shifts/${source.id}/duplicate`, {
      data: { date: "2027-05-04", startTime: "09:00", endTime: "13:00" },
    });
    expect(validDraftRes.status, validDraftRes.text).toBe(201);
    const validDraftBody = expectJsonContent(validDraftRes, 201);
    createdShifts.push(validDraftBody.shift.id);
    expect(validDraftBody.shift.status).toBe("draft");
    expect(validDraftBody.shift.date).toBe("2027-05-04");
    expect(Number(validDraftBody.shift.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(Array.isArray(validDraftBody.warnings)).toBe(true);
    expect(
      validDraftBody.warnings.some(
        (w: any) => w.code === "availability" && typeof w.message === "string" && w.message.length > 0,
      ),
    ).toBe(true);

    // Explicit published duplicate also passes conflict checks on a valid slot.
    const validPublishedRes = await manager.post(`/api/shifts/${source.id}/duplicate`, {
      data: { date: "2027-05-05", startTime: "09:00", endTime: "13:00", status: "published" },
    });
    expect(validPublishedRes.status, validPublishedRes.text).toBe(201);
    const validPublishedBody = expectJsonContent(validPublishedRes, 201);
    createdShifts.push(validPublishedBody.shift.id);
    expect(validPublishedBody.shift.status).toBe("published");
    expect(Array.isArray(validPublishedBody.warnings)).toBe(true);
    expectJsonContent(await owen.get(`/api/shifts/${validPublishedBody.shift.id}`), 200);
  } finally {
    if (owenTouched) await resetAvailability(owen);
    if (leaveId !== null) {
      try {
        await owen.post(`/api/leave/${leaveId}/cancel`, { data: {} });
      } catch {
        // cleanup best-effort
      }
    }
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-11 regression: publish-all validates drafts pairwise and fails all-or-nothing", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const guestDesk = dir.areaId("Guest Experience");
  const weekStart = "2027-05-17";
  const createdShifts: Array<number | string> = [];
  try {
    const owenId = dir.staffId("owen@kestrel.test");
    const draftA = insertDraftShiftInDb({
      employeeId: owenId,
      locationId: locationKp,
      areaId: floorLead,
      date: "2027-05-17",
      startTime: "09:00",
      endTime: "13:00",
      notes: "AC11 publish-all overlapping draft A",
    });
    createdShifts.push(draftA);
    const draftB = insertDraftShiftInDb({
      employeeId: owenId,
      locationId: locationKp,
      areaId: floorLead,
      date: "2027-05-17",
      startTime: "11:00",
      endTime: "15:00",
      notes: "AC11 publish-all overlapping draft B",
    });
    createdShifts.push(draftB);
    const siblingDraft = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-05-18",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC11 publish-all valid sibling",
      status: "draft",
    });
    createdShifts.push(siblingDraft.id);

    const res = await manager.post("/api/shifts/publish-all", {
      data: { weekStart, locationId: locationKp },
    });
    const err = expectJsonError(res, 409);
    expect(err).toMatch(/overlap|conflict/i);

    for (const id of [draftA, draftB, siblingDraft.id]) {
      const shift = expectJsonContent(await manager.get(`/api/shifts/${id}`), 200).shift;
      expect(shift.status, `shift ${id} must remain draft after failed publish-all`).toBe("draft");
    }
    const owenSchedule = expectJsonContent(
      await owen.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect(
      (owenSchedule.shifts as Array<any>).some((s) =>
        [draftA, draftB].map(Number).includes(Number(s.id)),
      ),
    ).toBe(false);
    const tessaSchedule = expectJsonContent(
      await tessa.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect(
      (tessaSchedule.shifts as Array<any>).some(
        (s) => Number(s.id) === Number(siblingDraft.id),
      ),
    ).toBe(false);
    const owenCalendar = expectJsonContent(
      await owen.get(`/api/calendar?weekStart=${weekStart}`),
      200,
    );
    expect(
      (owenCalendar.shifts as Array<any>).some((s) =>
        [draftA, draftB].map(Number).includes(Number(s.id)),
      ),
    ).toBe(false);
    const tessaCalendar = expectJsonContent(
      await tessa.get(`/api/calendar?weekStart=${weekStart}`),
      200,
    );
    expect(
      (tessaCalendar.shifts as Array<any>).some(
        (s) => Number(s.id) === Number(siblingDraft.id),
      ),
    ).toBe(false);

    const owenNotifications = await getNotifications(owen);
    const failedShiftIds = new Set([draftA, draftB, Number(siblingDraft.id)].map(Number));
    expect(
      owenNotifications.notifications.some(
        (n) => n.type === "shift_published" && failedShiftIds.has(Number(n.entityId)),
      ),
    ).toBe(false);
    const tessaNotifications = await getNotifications(tessa);
    expect(
      tessaNotifications.notifications.some(
        (n) =>
          n.type === "shift_published" &&
          Number(n.entityId) === Number(siblingDraft.id),
      ),
    ).toBe(false);
  } finally {
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-10 regression: linked timesheet blocks delete across status trick paths without data loss", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const shift = await createShift(manager, dir, "owen@kestrel.test", {
    date: "2027-06-07",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    notes: "AC10 linked timesheet status trick guard",
    locationId: dir.locationId("Digipark Sydney"),
    areaId: dir.areaId("Manager/Supervisor"),
    status: "published",
  });
  let entryId: number | null = null;
  try {
    entryId = insertLinkedTimesheetEntry(dir.staffId("owen@kestrel.test"), shift.id);

    // Published delete is blocked and preserves both shift and linked timesheet.
    expectJsonError(await manager.delete(`/api/shifts/${shift.id}`), 409);
    expect(timesheetRowsForShift(shift.id).some((r) => Number(r.id) === entryId)).toBe(true);
    expect(expectJsonContent(await manager.get(`/api/shifts/${shift.id}`), 200).shift.status).toBe(
      "published",
    );

    // Unpublish trick: either rejected or allowed, but delete must still be 409.
    const unpublishRes = await manager.post(`/api/shifts/${shift.id}/unpublish`, { data: {} });
    expect(
      [200, 409],
      `unpublish with linked timesheet returned ${unpublishRes.status}: ${unpublishRes.text}`,
    ).toContain(unpublishRes.status);
    if (unpublishRes.status === 200) {
      expect(expectJsonContent(unpublishRes, 200).shift.status).toBe("draft");
    }
    expectJsonError(await manager.delete(`/api/shifts/${shift.id}`), 409);
    expectJsonContent(await manager.get(`/api/shifts/${shift.id}`), 200);
    expect(timesheetRowsForShift(shift.id).some((r) => Number(r.id) === entryId)).toBe(true);

    // PATCH-to-draft trick: delete must still be 409 with data preserved.
    const patchRes = await manager.patch(`/api/shifts/${shift.id}`, {
      data: { status: "draft" },
    });
    expect(
      [200, 409],
      `PATCH-to-draft with linked timesheet returned ${patchRes.status}: ${patchRes.text}`,
    ).toContain(patchRes.status);
    if (patchRes.status === 200) {
      expect(expectJsonContent(patchRes, 200).shift.status).toBe("draft");
    }
    expectJsonError(await manager.delete(`/api/shifts/${shift.id}`), 409);
    expectJsonContent(await manager.get(`/api/shifts/${shift.id}`), 200);
    expect(timesheetRowsForShift(shift.id).some((r) => Number(r.id) === entryId)).toBe(true);
  } finally {
    if (entryId !== null) deleteTimesheetEntry(entryId);
    await cleanupShifts(manager, [shift.id]);
  }
});

test("AC-35 UI: shared modal closes on backdrop click but not inside and restores focus", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
  await gotoWithQuery(page, "/schedule", {
    weekStart: "2027-06-14",
    locationId: dir.locationId("Digipark Sydney"),
  });
  const trigger = page.getByRole("button", { name: /^add shift$/i });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: /^add shift$/i });
  await expect(dialog).toBeVisible();

  // Clicking inside the dialog must not dismiss it.
  await dialog.getByRole("heading", { name: /^add shift$/i }).click();
  await expect(dialog).toBeVisible();

  // Clicking the backdrop outside the dialog closes it and restores focus.
  const box = await dialog.boundingBox();
  expect(box, "dialog must have a bounding box").not.toBeNull();
  expect(box!.x, "dialog should not cover the left edge of the viewport").toBeGreaterThan(20);
  expect(box!.y, "dialog should not cover the top edge of the viewport").toBeGreaterThan(20);
  await page.mouse.click(8, 8);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  // Escape still closes and restores focus to the trigger.
  await trigger.click();
  const reopened = page.getByRole("dialog", { name: /^add shift$/i });
  await expect(reopened).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reopened).toBeHidden();
  await expect(trigger).toBeFocused();
});

async function addDateBlockFor(client: any, date: string): Promise<{ id: number | null }> {
  const res = await client.post("/api/availability/date-blocks", { data: { date } });
  expect(res.status, `add date block failed: ${res.status} ${res.text}`).toBe(201);
  const body = expectJsonContent(res, 201);
  return { id: Number(body.dateBlock?.id ?? body.id) };
}
