/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from "@playwright/test";
import {
  addDays,
  cleanupShifts,
  createShift,
  createShiftRaw,
  gotoWithQuery,
  loadDirectory,
  managerClient,
  putAvailability,
  resetAvailability,
  sydneyToday,
  weekStartOf,
} from "./support/phase2";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";

// AC-9, AC-10, AC-11: manager Week-by-Area schedule UI (desktop + mobile),
// shift dialog CRUD/draft/publish/duplicate/delete, conflict/warning feedback.

async function visibleShiftIds(page: Page): Promise<string[]> {
  const blocks = page.locator('[data-testid="shift-block"]:visible');
  const count = await blocks.count();
  const ids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = await blocks.nth(i).getAttribute("data-shift-id");
    if (id) ids.push(id);
  }
  return ids;
}

test("AC-9: manager Week-by-Area schedule shows Mon-Sun grid, navigation, location switcher, search, area bands, open shifts and legend", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-03-01";
  const locationKp = dir.locationId("Kestrel Pavilion");
  const locationNq = dir.locationId("North Quay");
  const createdIds: Array<number | string> = [];
  try {
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-03-01",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      notes: "AC9 Owen morning",
      locationId: locationKp,
      areaId: dir.areaId("Floor Lead"),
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
      areaId: dir.areaId("Guest Desk"),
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
      areaId: dir.areaId("Guest Desk"),
      status: "published",
    });
    createdIds.push(openShift.id);
    const northShift = await createShift(manager, dir, "sora@kestrel.test", {
      date: "2027-03-04",
      startTime: "12:00",
      endTime: "16:00",
      breakMinutes: 0,
      notes: "AC9 North Quay shift",
      locationId: locationNq,
      areaId: dir.areaId("Guest Desk"),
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
        `[data-testid="area-band"][data-area-id="${dir.areaId("Floor Lead")}"] [data-testid="shift-block"][data-shift-id="${owenShift.id}"]`,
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
    await locationSelect.selectOption({ label: "North Quay" });
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${northShift.id}"]`)).toBeVisible();
    await expect(owenBlock).toBeHidden();
    await locationSelect.selectOption({ label: "Kestrel Pavilion" });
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
  }
});

test("AC-10: manager shift create/edit/duplicate/delete, draft publish/unpublish, publish-all and reload persistence", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const employee = await (await import("./support/phase2")).employeeClient("owen@kestrel.test");
  const weekStart = "2027-03-15";
  const locationKp = dir.locationId("Kestrel Pavilion");
  const createdIds: Array<number | string> = [];
  try {
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });

    // Create a draft via the UI.
    await page.getByRole("button", { name: /^add shift$/i }).click();
    const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    await addDialog.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    await addDialog.getByLabel(/^location$/i).selectOption({ label: "Kestrel Pavilion" });
    await addDialog.getByLabel(/^area$/i).selectOption({ label: "Floor Lead" });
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

    // Duplicate produces a second draft, and Publish all drafts publishes both.
    await block.getByRole("button", { name: /^edit$/i }).click();
    const dupDialog = page.getByRole("dialog", { name: /^edit shift$/i });
    await expect(dupDialog).toBeVisible();
    await dupDialog.getByRole("button", { name: /^duplicate$/i }).click();
    await expect(dupDialog).toBeHidden();
    await expect(page.locator('[data-testid="shift-block"][data-date="2027-03-15"]')).toHaveCount(2);
    const idsBeforePublish = await visibleShiftIds(page);
    for (const id of idsBeforePublish) {
      if (Number(id) !== shiftId) createdIds.push(Number(id));
    }
    await page.getByRole("button", { name: /^publish all drafts$/i }).click();
    await expect(page.locator('[data-testid="shift-block"][data-date="2027-03-15"][data-status="draft"]')).toHaveCount(0);
    for (const id of idsBeforePublish) {
      expectJsonContent(await manager.get(`/api/shifts/${id}`), 200);
      expect(expectJsonContent(await manager.get(`/api/shifts/${id}`), 200).shift.status).toBe("published");
    }

    // Delete the duplicate via the edit dialog.
    const duplicateId = idsBeforePublish.find((id) => Number(id) !== shiftId)!;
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
    locationId: dir.locationId("Kestrel Pavilion"),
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
  const locationKp = dir.locationId("Kestrel Pavilion");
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
    await dialog.getByLabel(/^location$/i).selectOption({ label: "Kestrel Pavilion" });
    await dialog.getByLabel(/^area$/i).selectOption({ label: "Floor Lead" });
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
    await conflictDialog.getByLabel(/^location$/i).selectOption({ label: "Kestrel Pavilion" });
    await conflictDialog.getByLabel(/^area$/i).selectOption({ label: "Floor Lead" });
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

test("AC-9 mobile: manager schedule day list works at 390px without overflow and dialog closes on Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-03-08";
  const locationKp = dir.locationId("Kestrel Pavilion");
  const createdIds: Array<number | string> = [];
  try {
    const shift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-03-08",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Floor Lead"),
      status: "published",
    });
    createdIds.push(shift.id);

    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const mobile = page.locator('[data-testid="mobile-schedule"]');
    await expect(mobile).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile manager schedule");

    const strip = page.locator('[data-testid="mobile-week-strip"]');
    await expect(strip).toBeVisible();
    const dayChip = strip.locator(`[data-testid="mobile-day-chip"][data-date="2027-03-08"]`);
    await expect(dayChip).toBeVisible();
    await dayChip.click();
    const dayList = page.locator('[data-testid="mobile-day-list"]');
    await expect(dayList).toBeVisible();
    await expect(dayList.locator(`[data-testid="mobile-shift"][data-shift-id="${shift.id}"]`)).toBeVisible();
    for (const name of [/^previous day$/i, /^next day$/i, /^today$/i]) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }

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
  const locationKp = dir.locationId("Kestrel Pavilion");
  const floorLead = dir.areaId("Floor Lead");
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
      areaId: dir.areaId("Guest Desk"),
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

async function addDateBlockFor(client: any, date: string): Promise<{ id: number | null }> {
  const res = await client.post("/api/availability/date-blocks", { data: { date } });
  expect(res.status, `add date block failed: ${res.status} ${res.text}`).toBe(201);
  const body = expectJsonContent(res, 201);
  return { id: Number(body.dateBlock?.id ?? body.id) };
}
