/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  addDateBlock,
  addDays,
  cleanupShifts,
  createShift,
  createShiftRaw,
  employeeClient,
  gotoWithQuery,
  loadDirectory,
  managerClient,
  putAvailability,
  resetAvailability,
  sydneyToday,
  weekStartOf,
  weeklyAvailabilityPayload,
} from "./support/phase2";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { execSql, queryOne } from "./support/db";

// AC-12, AC-14 (and AC-11 soft warnings): employee calendar/Home/read-only
// team schedule, availability editor + markers + warnings + own-only RBAC.

test("AC-12: employee calendar week grid, totals, Home upcoming and read-only team schedule show only published shifts", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-05-03";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    const owenMonday = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-03",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 Owen Monday",
      status: "published",
    });
    createdIds.push(owenMonday.id);
    const owenTuesday = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-04",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 Owen Tuesday",
      status: "published",
    });
    createdIds.push(owenTuesday.id);
    const owenDraft = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-05",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 Owen draft",
      status: "draft",
    });
    createdIds.push(owenDraft.id);
    const tessaTuesday = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-05-04",
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC12 Tessa Tuesday",
      status: "published",
    });
    createdIds.push(tessaTuesday.id);

    // Calendar API: own published shifts + totals; draft excluded.
    const owen = await employeeClient("owen@kestrel.test");
    const calendarRes = await owen.get(`/api/calendar?weekStart=${weekStart}`);
    const calendar = expectJsonContent(calendarRes, 200);
    expect(calendar.weekStart).toBe(weekStart);
    expect(calendar.weekEnd).toBe(addDays(weekStart, 6));
    expect(calendar.totals.shiftCount).toBe(2);
    expect(Number(calendar.totals.totalMinutes)).toBe(690);
    expect(Number(calendar.totals.totalHours)).toBeCloseTo(11.5, 5);
    const calendarIds = (calendar.shifts as Array<any>).map((s) => Number(s.id));
    expect(calendarIds).toEqual(expect.arrayContaining([Number(owenMonday.id), Number(owenTuesday.id)]));
    expect(calendarIds).not.toContain(Number(owenDraft.id));
    expect(calendarIds).not.toContain(Number(tessaTuesday.id));
    expect((calendar.shifts as Array<any>).every((s) => s.status === "published")).toBe(true);

    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    await expect(page.locator("h1").first()).toContainText(/calendar/i);
    await expect(page.locator('[data-testid="calendar-week"]')).toBeVisible();
    for (let offset = 0; offset < 7; offset += 1) {
      await expect(page.locator(`[data-testid="calendar-day"][data-date="${addDays(weekStart, offset)}"]`)).toBeVisible();
    }
    const totals = page.locator('[data-testid="calendar-totals"]');
    await expect(totals).toBeVisible();
    await expect(totals).toContainText(/2 shifts/i);
    await expect(totals).toContainText(/11\.5\s*hours/i);

    const mondayCard = page.locator(`[data-testid="calendar-shift"][data-shift-id="${owenMonday.id}"]`);
    await expect(mondayCard).toBeVisible();
    await expect(mondayCard).toContainText(/9:00\s*am\s*[–-]\s*5:00\s*pm/i);
    await expect(mondayCard).toContainText(/Manager\/Supervisor/i);
    await expect(mondayCard).toContainText(/Digipark Sydney/i);
    await expect(mondayCard).toContainText(/Break:\s*30\s*min/i);
    await expect(mondayCard).toContainText(/Duration:\s*7\.5\s*h/i);
    await expect(mondayCard).toContainText(/Published/i);
    await expect(page.locator(`[data-testid="calendar-shift"][data-shift-id="${owenDraft.id}"]`)).toHaveCount(0);
    await expect(page.locator(`[data-testid="calendar-shift"][data-shift-id="${tessaTuesday.id}"]`)).toHaveCount(0);

    // Week navigation updates displayed days.
    await page.getByRole("button", { name: /^next week$/i }).click();
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${addDays(weekStart, 7)}"]`)).toBeVisible();
    await page.getByRole("button", { name: /^previous week$/i }).click();
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${weekStart}"]`)).toBeVisible();
    await page.getByRole("button", { name: /^today$/i }).click();
    await expect(
      page.locator(`[data-testid="calendar-day"][data-date="${weekStartOf(sydneyToday())}"]`),
    ).toBeVisible();

    // Employee read-only team Week-by-Area schedule: published only, no manager controls.
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    await expect(page.locator('[data-testid="week-grid"]')).toBeVisible();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${owenMonday.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${tessaTuesday.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="shift-block"][data-shift-id="${owenDraft.id}"]`)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^add shift$/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^edit$/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^publish all drafts$/i })).toHaveCount(0);
    const teamApi = expectJsonContent(
      await owen.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    expect((teamApi.shifts as Array<any>).some((s) => Number(s.id) === Number(owenDraft.id))).toBe(false);
    expect((teamApi.shifts as Array<any>).some((s) => Number(s.id) === Number(tessaTuesday.id))).toBe(true);

    // Home upcoming shifts: future published shifts only; drafts never shown.
    const futureDate = addDays(sydneyToday(), 5);
    const upcoming = await createShift(manager, dir, "owen@kestrel.test", {
      date: futureDate,
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 upcoming",
      status: "published",
    });
    createdIds.push(upcoming.id);
    const futureDraft = await createShift(manager, dir, "owen@kestrel.test", {
      date: addDays(sydneyToday(), 6),
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 upcoming draft",
      status: "draft",
    });
    createdIds.push(futureDraft.id);
    await page.goto("/home");
    await expect(page.getByRole("heading", { name: /upcoming shifts/i })).toBeVisible();
    const upcomingSection = page.locator('[data-testid="upcoming-shifts"]');
    await expect(upcomingSection).toBeVisible();
    await expect(upcomingSection.locator(`[data-testid="upcoming-shift"][data-shift-id="${upcoming.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="upcoming-shift"][data-shift-id="${futureDraft.id}"]`)).toHaveCount(0);
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-12: calendar shows pending offer/swap status and mobile 390px day list without overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const weekStart = "2027-05-10";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  let offerId: number | null = null;
  let swapId: number | null = null;
  const notificationMaxId = Number(
    queryOne("SELECT COALESCE(MAX(id), 0) AS max_id FROM notifications")?.max_id ?? 0,
  );
  try {
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-05-10",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC12 calendar mobile",
      status: "published",
    });
    createdIds.push(owenShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-05-11",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Guest Experience"),
      notes: "AC12 swap target",
      status: "published",
    });
    createdIds.push(tessaShift.id);

    // Pending offer status on calendar API + UI.
    const offerRes = await owen.post("/api/shift-offers", {
      data: { shiftId: owenShift.id, targetType: "location", note: "Need cover" },
    });
    expect(offerRes.status, offerRes.text).toBe(201);
    const offer = expectJsonContent(offerRes, 201).offer;
    offerId = Number(offer.id);
    const pendingCalendar = expectJsonContent(await owen.get(`/api/calendar?weekStart=${weekStart}`), 200);
    const pendingShift = (pendingCalendar.shifts as Array<any>).find((s) => Number(s.id) === Number(owenShift.id));
    expect(pendingShift?.offerPending).toBe(true);

    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const card = page.locator(`[data-testid="calendar-shift"][data-shift-id="${owenShift.id}"]`);
    await expect(card).toBeVisible();
    await expect(card).toContainText(/offer pending/i);
    await expect(card).toHaveAttribute("data-offer-pending", "true");
    const withdrawOffer = card.getByRole("button", { name: /^withdraw offer$/i });
    await expect(withdrawOffer).toBeVisible();
    await withdrawOffer.click();
    await expect(card).not.toHaveAttribute("data-offer-pending", "true");
    const offersAfter = expectJsonContent(await manager.get("/api/shift-offers"), 200);
    const withdrawnOffer = (offersAfter.offers as Array<any>).find((o) => Number(o.id) === Number(offerId));
    expect(withdrawnOffer?.status).toBe("withdrawn");

    // Pending swap status on calendar API + UI.
    const swapRes = await owen.post("/api/shift-swaps", {
      data: { requesterShiftId: owenShift.id, targetShiftId: tessaShift.id, note: "Swap?" },
    });
    expect(swapRes.status, swapRes.text).toBe(201);
    const swap = expectJsonContent(swapRes, 201).swap;
    swapId = Number(swap.id);
    const swapCalendar = expectJsonContent(await owen.get(`/api/calendar?weekStart=${weekStart}`), 200);
    const swapShift = (swapCalendar.shifts as Array<any>).find((s) => Number(s.id) === Number(owenShift.id));
    expect(swapShift?.swapPending).toBe(true);
    await page.reload();
    const swapCard = page.locator(`[data-testid="calendar-shift"][data-shift-id="${owenShift.id}"]`);
    await expect(swapCard).toContainText(/swap pending/i);
    await expect(swapCard).toHaveAttribute("data-swap-pending", "true");
    await expect(swapCard.getByRole("button", { name: /^withdraw swap$/i })).toBeVisible();
    const withdrawSwap = await owen.post(`/api/shift-swaps/${swapId}/withdraw`, { data: {} });
    expect(withdrawSwap.status, withdrawSwap.text).toBe(200);

    // Mobile 390px calendar: week strip + day list, no horizontal overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoWithQuery(page, "/calendar", { weekStart });
    const mobile = page.locator('[data-testid="calendar-mobile"]');
    await expect(mobile).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile employee calendar");
    const strip = page.locator('[data-testid="calendar-week-strip"]');
    await expect(strip).toBeVisible();
    const chip = strip.locator(`[data-testid="calendar-day-chip"][data-date="2027-05-10"]`);
    await expect(chip).toBeVisible();
    await chip.click();
    const dayList = page.locator('[data-testid="calendar-day-list"]');
    await expect(dayList).toBeVisible();
    await expect(dayList.locator(`[data-testid="calendar-shift"][data-shift-id="${owenShift.id}"]`)).toBeVisible();
  } finally {
    if (offerId !== null && swapId !== null) {
      // Both were already withdrawn above; cleanup is best-effort for failure cases.
      try {
        await owen.post(`/api/shift-offers/${offerId}/withdraw`, { data: {} });
      } catch {
        // ignore
      }
      try {
        await owen.post(`/api/shift-swaps/${swapId}/withdraw`, { data: {} });
      } catch {
        // ignore
      }
    }
    await cleanupShifts(manager, createdIds);
    execSql("DELETE FROM notifications WHERE id > ?", notificationMaxId);
  }
});

test("AC-14: employee edits weekly availability and date blocks via UI; persists and shows markers to manager/calendar", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const nadia = await employeeClient("nadia@kestrel.test");
  const weekStart = "2027-06-14";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    await signIn(page, "nadia@kestrel.test", SEED_PASSWORD);
    await page.goto("/availability");
    await expect(page.locator("h1").first()).toContainText(/availability/i);
    const weekly = page.locator('[data-testid="weekly-availability"]');
    await expect(weekly).toBeVisible();

    const tuesdayAvailable = page.getByLabel(/^Available on Tuesday$/i);
    const wednesdayStart = page.getByLabel(/^Wednesday start$/i);
    const wednesdayEnd = page.getByLabel(/^Wednesday end$/i);
    await expect(tuesdayAvailable).toBeVisible();
    if (await tuesdayAvailable.isChecked()) await tuesdayAvailable.uncheck();
    await wednesdayStart.fill("10:00");
    await wednesdayEnd.fill("14:00");
    await page.getByRole("button", { name: /^save availability$/i }).click();

    // Date-specific block.
    const dateInput = page.getByLabel(/^Unavailable date$/i);
    await expect(dateInput).toBeVisible();
    await dateInput.fill("2027-06-17");
    await page.getByRole("button", { name: /^add unavailable date$/i }).click();
    const blockRow = page.locator('[data-testid="unavailable-date"][data-date="2027-06-17"]');
    await expect(blockRow).toBeVisible();

    // Persist across reload.
    await page.reload();
    await expect(page.getByLabel(/^Available on Tuesday$/i)).not.toBeChecked();
    await expect(page.getByLabel(/^Wednesday start$/i)).toHaveValue("10:00");
    await expect(page.getByLabel(/^Wednesday end$/i)).toHaveValue("14:00");
    await expect(page.locator('[data-testid="unavailable-date"][data-date="2027-06-17"]')).toBeVisible();

    const ownAvailability = expectJsonContent(await nadia.get("/api/availability"), 200);
    const tuesday = (ownAvailability.weekly as Array<any>).find((d) => d.weekday === "tuesday");
    const wednesday = (ownAvailability.weekly as Array<any>).find((d) => d.weekday === "wednesday");
    expect(tuesday?.available).toBe(false);
    expect(wednesday?.available).toBe(true);
    expect(wednesday?.startTime).toBe("10:00");
    expect(wednesday?.endTime).toBe("14:00");
    expect((ownAvailability.dateBlocks as Array<any>).some((b) => b.date === "2027-06-17")).toBe(true);

    // Manager can read the employee's availability.
    const managerAvailability = expectJsonContent(
      await manager.get(`/api/availability?employeeId=${dir.staffId("nadia@kestrel.test")}`),
      200,
    );
    expect((managerAvailability.weekly as Array<any>).find((d) => d.weekday === "tuesday")?.available).toBe(false);

    // Manager schedule API + UI show unavailable markers for the viewed week.
    const scheduleApi = expectJsonContent(
      await manager.get(`/api/schedule?weekStart=${weekStart}&locationId=${locationKp}`),
      200,
    );
    const unavailable = scheduleApi.unavailable as Array<any>;
    expect(
      unavailable.some(
        (entry) =>
          Number(entry.employeeId) === dir.staffId("nadia@kestrel.test") &&
          entry.date === "2027-06-17" &&
          entry.source === "date_block",
      ),
    ).toBe(true);
    expect(
      unavailable.some(
        (entry) =>
          Number(entry.employeeId) === dir.staffId("nadia@kestrel.test") &&
          entry.date === "2027-06-15" &&
          entry.source === "weekly_unavailable",
      ),
    ).toBe(true);

    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const managerMarker = page.locator(
      `[data-testid="unavailable-marker"][data-date="2027-06-17"][data-employee-id="${dir.staffId("nadia@kestrel.test")}"]`,
    );
    await expect(managerMarker).toBeVisible();

    // Employee calendar shows unavailable marker for the block date.
    await page.context().clearCookies();
    await signIn(page, "nadia@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    await expect(
      page.locator(`[data-testid="unavailable-marker"][data-date="2027-06-17"]`),
    ).toBeVisible();

    // Date-block feeds AC-11 warning on an assignment for that date.
    const warningShift = await createShiftRaw(manager, dir, "nadia@kestrel.test", {
      date: "2027-06-17",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: dir.areaId("Reception and 7D Cinema"),
      notes: "AC14 date block warning",
      status: "published",
    });
    expect(warningShift.res.status, warningShift.res.text).toBe(201);
    const warningBody = expectJsonContent(warningShift.res, 201);
    createdIds.push(warningBody.shift.id);
    expect((warningBody.warnings as Array<any>).some((w) => w.code === "unavailable_date")).toBe(true);
  } finally {
    await resetAvailability(nadia);
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-14/AC-33: availability API validation and own-only authorization; managers can only read others", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const tessaId = dir.staffId("tessa@kestrel.test");
  let tessaBlockId: number | null = null;
  try {
    await resetAvailability(owen);
    await resetAvailability(tessa);
    const own = expectJsonContent(await owen.get("/api/availability"), 200);
    expect((own.weekly as Array<any>).length).toBe(7);
    expect(own.weekly.every((d: any) => d.available === true)).toBe(true);

    // Own-only reads/writes.
    expectJsonError(await owen.get(`/api/availability?employeeId=${tessaId}`), 403);
    const foreignPut = await owen.request("PUT", "/api/availability/weekly", {
      data: { employeeId: tessaId, weekly: weeklyAvailabilityPayload() },
    });
    expectJsonError(foreignPut, 403);
    const blockRes = await addDateBlock(tessa, "2027-07-05");
    expect(blockRes.status, blockRes.text).toBe(201);
    tessaBlockId = Number(expectJsonContent(blockRes, 201).dateBlock.id);
    const foreignDelete = await owen.delete(`/api/availability/date-blocks/${tessaBlockId}`);
    expectJsonError(foreignDelete, [403, 404]);
    const tessaAfter = expectJsonContent(await tessa.get("/api/availability"), 200);
    expect((tessaAfter.dateBlocks as Array<any>).some((b) => Number(b.id) === tessaBlockId)).toBe(true);

    // Manager read requires employeeId and can read another employee.
    expectJsonError(await manager.get("/api/availability"), 400);
    expectJsonContent(await manager.get(`/api/availability?employeeId=${tessaId}`), 200);
    expectJsonError(await manager.get("/api/availability?employeeId=999999"), 404);

    // Validation errors and no partial writes.
    const invalidPayloads: Array<Record<string, unknown>> = [
      { weekly: weeklyAvailabilityPayload().slice(0, 6) },
      { weekly: [{ weekday: "funday", available: true, startTime: null, endTime: null }] },
      {
        weekly: weeklyAvailabilityPayload({
          monday: { available: true, startTime: "17:00", endTime: "09:00" },
        }),
      },
      { weekly: weeklyAvailabilityPayload({ monday: { available: true, startTime: "09:00" } }) },
      {
        weekly: weeklyAvailabilityPayload({
          monday: { available: false, startTime: "09:00", endTime: "17:00" },
        }),
      },
    ];
    for (const payload of invalidPayloads) {
      const res = await owen.request("PUT", "/api/availability/weekly", { data: payload });
      expectJsonError(res, 400);
    }
    const unchanged = expectJsonContent(await owen.get("/api/availability"), 200);
    expect(unchanged.weekly.every((d: any) => d.available === true)).toBe(true);

    // Valid update persists and normalizes times.
    const valid = await putAvailability(owen, {
      monday: { available: true, startTime: "09:00", endTime: "17:00" },
      tuesday: { available: false },
    });
    expect(valid.status, valid.text).toBe(200);
    const saved = expectJsonContent(await owen.get("/api/availability"), 200);
    expect(saved.weekly.find((d: any) => d.weekday === "monday")?.startTime).toBe("09:00");
    expect(saved.weekly.find((d: any) => d.weekday === "tuesday")?.available).toBe(false);
  } finally {
    if (tessaBlockId !== null) {
      try {
        await tessa.delete(`/api/availability/date-blocks/${tessaBlockId}`);
      } catch {
        // cleanup best-effort
      }
    }
    await resetAvailability(owen);
    await resetAvailability(tessa);
  }
});
