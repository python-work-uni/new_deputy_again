/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Dialog, type Locator, type Page } from "@playwright/test";
import { newClient } from "./support/http";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { withDb } from "./support/db";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import {
  addDays,
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  loadDirectory,
  managerClient,
  weekStartOf,
} from "./support/phase2";

// Phase 13 AC-56 / AC-57:
// AC-56 desktop 1280px manager Schedule employee strip shows a two-decimal
// `X.XX hrs` counter (data-testid="employee-hours") inline right of every
// active employee name on the same row: viewed Monday-Sunday week, paid
// duration minus unpaid breaks, draft+published assigned only, open/leave/
// unavailable/other-week excluded, location-filter scoped, search ignored,
// live refresh after drag assign/reassign/edit/delete/publish/week/location
// changes, reload persistence, no 1280px overflow, and no counter on employee
// or manager mobile views / accessible pickers.
// AC-57 manager Settings -> Locations add/edit/delete on desktop and manager
// mobile, new location selectable in Schedule filter and Staff primary-location
// select, in-use delete rejected without orphans, RBAC/error shape unchanged,
// cleanup restores the single Digipark Sydney baseline.

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function requireSeededLocationId(dir: Awaited<ReturnType<typeof loadDirectory>>, name: string): number {
  const found = dir.locations.find((location) => String(location.name) === name);
  expect(found, `seeded baseline location "${name}" must exist`).toBeTruthy();
  return Number(found!.id);
}

function requireBaselineLocationId(dir: Awaited<ReturnType<typeof loadDirectory>>): number {
  const found = dir.locations.find((location) => Number(location.id) === 1);
  expect(found, "seeded baseline location id 1 must exist").toBeTruthy();
  return Number(found!.id);
}

async function createOpenShift(
  manager: Awaited<ReturnType<typeof managerClient>>,
  dir: Awaited<ReturnType<typeof loadDirectory>>,
  overrides: {
    date: string;
    startTime: string;
    endTime: string;
    breakMinutes?: number;
    locationId: number;
    areaId?: number;
    status?: "draft" | "published";
    notes?: string;
  },
): Promise<Record<string, any>> {
  const res = await manager.post("/api/shifts", {
    data: {
      employeeId: null,
      locationId: overrides.locationId,
      areaId: overrides.areaId ?? dir.areaId("7D"),
      date: overrides.date,
      startTime: overrides.startTime,
      endTime: overrides.endTime,
      breakMinutes: overrides.breakMinutes ?? 0,
      notes: overrides.notes ?? "",
      status: overrides.status ?? "published",
    },
  });
  expect(res.status, res.text).toBe(201);
  return expectJsonContent(res, 201).shift as Record<string, any>;
}

async function gotoSchedule(
  page: Page,
  weekStart: string,
  locationId?: number | string | null,
): Promise<void> {
  const query = new URLSearchParams({ weekStart });
  if (locationId !== undefined && locationId !== null && String(locationId).length > 0) {
    query.set("locationId", String(locationId));
  }
  await page.goto(`/schedule?${query.toString()}`);
  await expect(page.locator("main")).toBeVisible();
  await expect(
    page
      .locator(
        '[data-testid="schedule-toolbar"]:visible, [data-testid="mobile-schedule"]:visible, [data-testid="day-column"]:visible',
      )
      .first(),
  ).toBeVisible();
}

function staffItem(page: Page, employeeId: number): Locator {
  return page.locator(
    `[data-testid="employee-list-item"][data-employee-id="${employeeId}"]`,
  );
}

function employeeHours(page: Page, employeeId: number): Locator {
  return staffItem(page, employeeId).locator('[data-testid="employee-hours"]');
}

async function expectEmployeeHours(
  page: Page,
  employeeId: number,
  expected: string,
): Promise<void> {
  const counter = employeeHours(page, employeeId);
  await expect(counter, `employee ${employeeId} employee-hours counter`).toBeVisible();
  await expect(counter, `employee ${employeeId} assigned hours`).toHaveText(expected);
}

async function expectInlinePlacement(
  page: Page,
  employeeId: number,
  fullName: string,
): Promise<void> {
  const item = staffItem(page, employeeId);
  await expect(item, `employee-list-item for ${fullName}`).toBeVisible();
  const metrics = await item.evaluate((el, name) => {
    const counter = el.querySelector('[data-testid="employee-hours"]');
    if (!counter) return null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let nameNode: Node | null = null;
    let node = walker.nextNode();
    while (node) {
      if ((node.textContent ?? "").includes(name)) {
        nameNode = node;
        break;
      }
      node = walker.nextNode();
    }
    if (!nameNode) return null;
    const range = document.createRange();
    range.selectNodeContents(nameNode);
    const rects = Array.from(range.getClientRects()).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    );
    if (rects.length === 0) return null;
    const nameRect = rects.reduce((best, rect) => (rect.top < best.top ? rect : best), rects[0]);
    const counterRect = counter.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    return {
      name: {
        left: nameRect.left,
        right: nameRect.right,
        top: nameRect.top,
        bottom: nameRect.bottom,
        mid: (nameRect.top + nameRect.bottom) / 2,
      },
      counter: {
        left: counterRect.left,
        right: counterRect.right,
        top: counterRect.top,
        bottom: counterRect.bottom,
        mid: (counterRect.top + counterRect.bottom) / 2,
      },
      item: {
        left: itemRect.left,
        right: itemRect.right,
        top: itemRect.top,
        bottom: itemRect.bottom,
      },
    };
  }, fullName);
  expect(metrics, `${fullName}: both name and employee-hours must render inside item`).not.toBeNull();
  expect(
    metrics!.counter.left,
    `${fullName}: counter must sit to the right of the name`,
  ).toBeGreaterThanOrEqual(metrics!.name.right - 1);
  expect(
    Math.abs(metrics!.counter.mid - metrics!.name.mid),
    `${fullName}: counter and name must be on the same row`,
  ).toBeLessThanOrEqual(8);
  expect(metrics!.counter.right, `${fullName}: counter must stay inside item`).toBeLessThanOrEqual(
    metrics!.item.right + 1,
  );
  expect(metrics!.counter.top, `${fullName}: counter top inside item`).toBeGreaterThanOrEqual(
    metrics!.item.top - 1,
  );
  expect(
    metrics!.counter.bottom,
    `${fullName}: counter bottom inside item`,
  ).toBeLessThanOrEqual(metrics!.item.bottom + 1);
}

async function allStripCounters(page: Page): Promise<Record<string, string>> {
  return page.locator('[data-testid="employee-list-item"]').evaluateAll((items) => {
    const out: Record<string, string> = {};
    for (const item of items) {
      const id = item.getAttribute("data-employee-id") ?? "";
      const counter = item.querySelector('[data-testid="employee-hours"]');
      out[id] = (counter?.textContent ?? "").trim();
    }
    return out;
  });
}

function registerDialogAccept(page: Page): () => void {
  const handler = (dialog: Dialog) => {
    void dialog.accept();
  };
  page.on("dialog", handler);
  return () => page.off("dialog", handler);
}

test("AC-56 desktop 1280: employee strip counters show exact examples for every active employee inline, count draft+published assigned only, scope by location, ignore search, follow viewed week and stay overflow-free", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2031-03-05");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const nextWeek = addDays(weekStart, 7);
  const digiparkId = requireBaselineLocationId(dir);
  const owenId = dir.staffId("owen@kestrel.test");
  const tessaId = dir.staffId("tessa@kestrel.test");
  const liamId = dir.staffId("liam@kestrel.test");
  const soraId = dir.staffId("sora@kestrel.test");
  const nadiaId = dir.staffId("nadia@kestrel.test");
  const elizabethId = dir.staffId("elizabeth@kestrel.test");
  const createdIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  let elizabethDeactivated = false;
  let leaveFixtureId: number | null = null;
  let unavailableFixtureId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "Phase13 Hours Temp Location");
    tempLocationId = Number(tempLocation.id);

    // Deactivate one staff member to prove inactive staff show no counter/row.
    const deactivate = await manager.patch(`/api/staff/${elizabethId}`, {
      data: { active: false },
    });
    expectJsonContent(deactivate, 200);
    elizabethDeactivated = true;

    // Exact examples: 7.50 hrs (draft), 1.00 hrs (published), 7.67 hrs
    // (460m paid = 09:00-17:00 minus 20m break), 3.00 hrs at second location.
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: dates[0],
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: digiparkId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "draft",
      notes: "AC56 owen 7.50 draft",
    });
    createdIds.push(owenShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dates[1],
      startTime: "09:00",
      endTime: "10:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
      notes: "AC56 tessa 1.00 published",
    });
    createdIds.push(tessaShift.id);
    const liamShift = await createShift(manager, dir, "liam@kestrel.test", {
      date: dates[2],
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 20,
      locationId: digiparkId,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
      notes: "AC56 liam 7.67",
    });
    createdIds.push(liamShift.id);
    const nadiaShift = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dates[3],
      startTime: "09:00",
      endTime: "12:00",
      breakMinutes: 0,
      locationId: tempLocationId,
      areaId: dir.areaId("Reception and 7D Cinema"),
      status: "published",
      notes: "AC56 nadia temp location 3.00",
    });
    createdIds.push(nadiaShift.id);
    // Open/unassigned published shift excluded.
    const openShift = await createOpenShift(manager, dir, {
      date: dates[0],
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("7D"),
      status: "published",
      notes: "AC56 open excluded",
    });
    createdIds.push(openShift.id);
    // Other week shift excluded from viewed week, shown after week navigation.
    const nextWeekShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: nextWeek,
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
      notes: "AC56 owen next week 8.00",
    });
    createdIds.push(nextWeekShift.id);
    // Approved leave + unavailable block for Sora must not create hours.
    const now = new Date().toISOString();
    withDb((db) => {
      leaveFixtureId = Number(
        db
          .prepare(
            `INSERT INTO leave_requests
               (employee_id, type, start_date, end_date, reason, status, created_at, updated_at)
             VALUES (?, 'annual', ?, ?, 'AC56 leave fixture', 'approved', ?, ?)`,
          )
          .run(soraId, weekStart, dates[6], now, now).lastInsertRowid,
      );
      unavailableFixtureId = Number(
        db
          .prepare(
            "INSERT INTO availability_date_blocks (employee_id, date, created_at) VALUES (?, ?, ?)",
          )
          .run(soraId, dates[0], now).lastInsertRowid,
      );
    });

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, digiparkId);

    const strip = page.locator('[data-testid="employee-list"]');
    await expect(strip).toBeVisible();
    const activeStaff = dir.staff
      .filter((person) => Boolean(Number(person.active)) && Number(person.id) !== elizabethId)
      .sort((a, b) => Number(a.id) - Number(b.id));
    await expect(page.locator('[data-testid="employee-list-item"]')).toHaveCount(activeStaff.length);
    await expect(staffItem(page, elizabethId), "inactive staff must remain absent from strip").toHaveCount(0);

    for (const person of activeStaff) {
      const fullName = `${String(person.firstName)} ${String(person.lastName)}`.trim();
      const counter = employeeHours(page, Number(person.id));
      await expect(counter, `${fullName} strip counter`).toBeVisible();
      await expect(counter, `${fullName} format`).toHaveText(/^\d+\.\d{2} hrs$/);
      await expectInlinePlacement(page, Number(person.id), fullName);
    }

    const expectedBase: Record<string, string> = {};
    for (const person of activeStaff) expectedBase[String(person.id)] = "0.00 hrs";
    expectedBase[String(owenId)] = "7.50 hrs";
    expectedBase[String(tessaId)] = "1.00 hrs";
    expectedBase[String(liamId)] = "7.67 hrs";
    expectedBase[String(soraId)] = "0.00 hrs";
    // Digipark Sydney filter excludes Nadia's temporary-location shift.
    expectedBase[String(nadiaId)] = "0.00 hrs";

    for (const person of activeStaff) {
      await expectEmployeeHours(page, Number(person.id), expectedBase[String(person.id)]);
    }
    expect(await allStripCounters(page)).toEqual(expectedBase);

    // Search text must not change any counter.
    const search = page.getByLabel(/^search employees$/i);
    await search.fill("Owen");
    await expectEmployeeHours(page, owenId, "7.50 hrs");
    await expectEmployeeHours(page, tessaId, "1.00 hrs");
    await expectEmployeeHours(page, liamId, "7.67 hrs");
    await expectEmployeeHours(page, soraId, "0.00 hrs");
    expect(await allStripCounters(page)).toEqual(expectedBase);
    await search.fill("");
    expect(await allStripCounters(page)).toEqual(expectedBase);

    // Location filter scopes counters: temporary location only counts Nadia.
    const locationSelect = page.locator('[data-testid="schedule-toolbar"]').getByLabel(/^location$/i);
    await locationSelect.selectOption({ label: tempLocation.name });
    const expectedTemp: Record<string, string> = {};
    for (const person of activeStaff) expectedTemp[String(person.id)] = "0.00 hrs";
    expectedTemp[String(nadiaId)] = "3.00 hrs";
    await expect
      .poll(async () => allStripCounters(page))
      .toEqual(expectedTemp);

    await locationSelect.selectOption({ label: "All locations" });
    const expectedAll: Record<string, string> = {
      ...expectedBase,
      [String(nadiaId)]: "3.00 hrs",
      [String(owenId)]: "7.50 hrs",
      [String(tessaId)]: "1.00 hrs",
      [String(liamId)]: "7.67 hrs",
    };
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedAll);

    await locationSelect.selectOption({ label: "Digipark Sydney" });
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedBase);

    // Week navigation: next week shows only Owen's 8h shift, previous returns.
    await page.getByRole("button", { name: /^next week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${nextWeek}"]`)).toBeVisible();
    const expectedNext: Record<string, string> = {};
    for (const person of activeStaff) expectedNext[String(person.id)] = "0.00 hrs";
    expectedNext[String(owenId)] = "8.00 hrs";
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedNext);
    await page.getByRole("button", { name: /^previous week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${weekStart}"]`)).toBeVisible();
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedBase);

    // Direct week URL load follows the viewed week, and reload persists counters.
    await gotoSchedule(page, nextWeek, digiparkId);
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedNext);
    await gotoSchedule(page, weekStart, digiparkId);
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedBase);
    await page.reload();
    await expect(page.locator('[data-testid="employee-list"]')).toBeVisible();
    await expect.poll(async () => allStripCounters(page)).toEqual(expectedBase);
    await expectNoHorizontalOverflow(page, "desktop 1280 schedule employee strip counters");
  } finally {
    await cleanupShifts(manager, createdIds);
    if (leaveFixtureId !== null) {
      withDb((db) => db.prepare("DELETE FROM leave_requests WHERE id = ?").run(leaveFixtureId));
    }
    if (unavailableFixtureId !== null) {
      withDb((db) =>
        db.prepare("DELETE FROM availability_date_blocks WHERE id = ?").run(unavailableFixtureId),
      );
    }
    await deleteLocationQuietly(manager, tempLocationId);
    if (elizabethDeactivated) {
      await manager
        .patch(`/api/staff/${elizabethId}`, { data: { active: true } })
        .catch(() => null);
    }
  }
});

test("AC-56 desktop 1280: counters refresh live after drag assign/reassign/edit/delete/publish, week navigation, location change and reload persistence", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2031-05-07");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const nextWeek = addDays(weekStart, 7);
  const digiparkId = requireBaselineLocationId(dir);
  const owenId = dir.staffId("owen@kestrel.test");
  const tessaId = dir.staffId("tessa@kestrel.test");
  const soraId = dir.staffId("sora@kestrel.test");
  const liamId = dir.staffId("liam@kestrel.test");
  const nadiaId = dir.staffId("nadia@kestrel.test");
  const createdIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "Phase13 Live Temp Location");
    tempLocationId = Number(tempLocation.id);
    const openShift = await createOpenShift(manager, dir, {
      date: dates[0],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("7D"),
      status: "published",
      notes: "AC56 live open shift 2h",
    });
    createdIds.push(openShift.id);
    const soraDraft = await createShift(manager, dir, "sora@kestrel.test", {
      date: dates[1],
      startTime: "09:00",
      endTime: "10:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("Guest Experience"),
      status: "draft",
      notes: "AC56 live sora draft 1h",
    });
    createdIds.push(soraDraft.id);
    const tempShift = await createShift(manager, dir, "liam@kestrel.test", {
      date: dates[4],
      startTime: "09:00",
      endTime: "11:30",
      breakMinutes: 0,
      locationId: tempLocationId,
      areaId: dir.areaId("Guest Experience"),
      status: "published",
      notes: "AC56 live temp location 2.50",
    });
    createdIds.push(tempShift.id);
    const nextWeekShift = await createShift(manager, dir, "nadia@kestrel.test", {
      date: nextWeek,
      startTime: "09:00",
      endTime: "10:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("Reception and 7D Cinema"),
      status: "published",
      notes: "AC56 live next week 1h",
    });
    createdIds.push(nextWeekShift.id);

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, digiparkId);
    await expectEmployeeHours(page, owenId, "0.00 hrs");
    await expectEmployeeHours(page, tessaId, "0.00 hrs");
    await expectEmployeeHours(page, soraId, "1.00 hrs");
    await expectEmployeeHours(page, liamId, "0.00 hrs");

    // Drag Owen onto the published open shift -> immediate open-shift assign, Owen 2.00.
    const owenItem = staffItem(page, owenId);
    await expect(owenItem).toHaveAttribute("draggable", "true");
    const openBlock = page.locator(`[data-testid="shift-block"][data-shift-id="${openShift.id}"]`);
    await expect(openBlock).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/open-shifts/${openShift.id}/assign`) &&
          res.request().method() === "POST",
      ),
      owenItem.dragTo(openBlock),
    ]);
    await expectEmployeeHours(page, owenId, "2.00 hrs");
    await expectEmployeeHours(page, tessaId, "0.00 hrs");

    // Drag Tessa onto Owen's filled shift -> overwrite confirm -> Cancel no change, Confirm reassigns.
    const filledBlock = page.locator(`[data-testid="shift-block"][data-shift-id="${openShift.id}"]`);
    await staffItem(page, tessaId).dragTo(filledBlock);
    let reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    await expectEmployeeHours(page, owenId, "2.00 hrs");
    await expectEmployeeHours(page, tessaId, "0.00 hrs");

    await staffItem(page, tessaId).dragTo(filledBlock);
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${openShift.id}`) &&
          res.request().method() === "PATCH",
      ),
      reassign.getByRole("button", { name: /^confirm reassign$/i }).click(),
    ]);
    await expect(reassign).toHaveCount(0);
    await expectEmployeeHours(page, owenId, "0.00 hrs");
    await expectEmployeeHours(page, tessaId, "2.00 hrs");

    // Edit the shift to 09:00-12:00 (3h) -> Tessa 3.00 live.
    const filled = page.locator(`[data-testid="shift-block"][data-shift-id="${openShift.id}"]`);
    await filled.getByRole("button", { name: /^edit$/i }).click();
    const editDialog = page.getByRole("dialog", { name: /^edit shift$/i });
    await expect(editDialog).toBeVisible();
    await editDialog.getByLabel(/^end time$/i).fill("12:00");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${openShift.id}`) &&
          res.request().method() === "PATCH",
      ),
      editDialog.getByRole("button", { name: /^save shift$/i }).click(),
    ]);
    await expect(editDialog).toHaveCount(0);
    await expectEmployeeHours(page, tessaId, "3.00 hrs");

    // Publish all drafts: draft-assigned Sora keeps 1.00 and shift becomes published live.
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/shifts/publish-all") && res.request().method() === "POST",
      ),
      page.getByRole("button", { name: /^publish all drafts$/i }).click(),
    ]);
    await expect.poll(async () => {
      const res = await manager.get(`/api/shifts/${soraDraft.id}`);
      return res.status === 200 ? expectJsonContent(res, 200).shift.status : null;
    }).toBe("published");
    await expectEmployeeHours(page, soraId, "1.00 hrs");
    await expectEmployeeHours(page, tessaId, "3.00 hrs");

    // Delete the filled shift via edit dialog -> Tessa 0.00 live.
    await filled.getByRole("button", { name: /^edit$/i }).click();
    const deleteDialog = page.getByRole("dialog", { name: /^edit shift$/i });
    await expect(deleteDialog).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${openShift.id}`) &&
          res.request().method() === "DELETE",
      ),
      deleteDialog.getByRole("button", { name: /^delete$/i }).click(),
    ]);
    await expect(deleteDialog).toHaveCount(0);
    await expectEmployeeHours(page, tessaId, "0.00 hrs");
    await expectEmployeeHours(page, soraId, "1.00 hrs");

    // Location filter change: All locations adds Liam's temp-location 2.50; temp only shows Liam.
    const locationSelect = page.locator('[data-testid="schedule-toolbar"]').getByLabel(/^location$/i);
    await locationSelect.selectOption({ label: "All locations" });
    await expectEmployeeHours(page, liamId, "2.50 hrs");
    await expectEmployeeHours(page, soraId, "1.00 hrs");
    await locationSelect.selectOption({ label: tempLocation.name });
    await expectEmployeeHours(page, liamId, "2.50 hrs");
    await expectEmployeeHours(page, soraId, "0.00 hrs");
    await locationSelect.selectOption({ label: "Digipark Sydney" });
    await expectEmployeeHours(page, liamId, "0.00 hrs");
    await expectEmployeeHours(page, soraId, "1.00 hrs");

    // Reload persistence.
    await page.reload();
    await expect(page.locator('[data-testid="employee-list"]')).toBeVisible();
    await expectEmployeeHours(page, soraId, "1.00 hrs");
    await expectEmployeeHours(page, tessaId, "0.00 hrs");
    await expectEmployeeHours(page, liamId, "0.00 hrs");

    // Week navigation updates to next week's Nadia 1.00 and back.
    await page.getByRole("button", { name: /^next week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${nextWeek}"]`)).toBeVisible();
    await expectEmployeeHours(page, nadiaId, "1.00 hrs");
    await expectEmployeeHours(page, soraId, "0.00 hrs");
    await page.getByRole("button", { name: /^previous week$/i }).click();
    await expect(page.locator(`[data-testid="day-column"][data-date="${weekStart}"]`)).toBeVisible();
    await expectEmployeeHours(page, nadiaId, "0.00 hrs");
    await expectEmployeeHours(page, soraId, "1.00 hrs");
    await expectNoHorizontalOverflow(page, "desktop 1280 schedule after live counter updates");
  } finally {
    await cleanupShifts(manager, createdIds);
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-56 surface: employees and manager mobile (day/week and accessible Assign picker) show no hours counter", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2031-07-09");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const digiparkId = requireBaselineLocationId(dir);
  const createdIds: Array<number | string> = [];
  try {
    const openShift = await createOpenShift(manager, dir, {
      date: dates[0],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("7D"),
      status: "published",
      notes: "AC56 surface open shift",
    });
    createdIds.push(openShift.id);
    const assignedShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: dates[0],
      startTime: "12:00",
      endTime: "15:00",
      breakMinutes: 0,
      locationId: digiparkId,
      areaId: dir.areaId("Manager/Supervisor"),
      status: "published",
      notes: "AC56 surface assigned shift",
    });
    createdIds.push(assignedShift.id);

    // Manager mobile 390 day and week views + accessible Assign picker.
    await page.setViewportSize(MOBILE);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, digiparkId);
    await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
    await expect(page.locator('[data-testid="employee-hours"]')).toHaveCount(0);
    await expect(page.locator("[data-hours]")).toHaveCount(0);
    await expect(page.locator('[data-testid="employee-list"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "manager mobile schedule no hours counter");

    // Accessible Assign employee chooser/picker on the open shift has no counter.
    const openRow = page.locator(`[data-testid="mobile-shift"][data-shift-id="${openShift.id}"]`);
    await expect(openRow).toBeVisible();
    const assign = openRow.locator('[data-testid="assign-shift"]').first();
    await expect(assign).toBeVisible();
    await assign.click();
    const chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await expect(chooser).toBeVisible();
    await expect(chooser.locator('[data-testid="employee-hours"]')).toHaveCount(0);
    await expect(chooser.locator("[data-hours]")).toHaveCount(0);
    await chooser.getByRole("button", { name: /^cancel$/i }).click();
    await expect(chooser).toHaveCount(0);

    // Week view toggle remains counter-free.
    const toggle = page.getByRole("button", { name: /toggle schedule view/i }).first();
    if ((await toggle.count()) > 0) {
      await toggle.click();
      await expect(page.locator('[data-testid="deputy-week-grid"]')).toBeVisible();
      await expect(page.locator('[data-testid="employee-hours"]')).toHaveCount(0);
    }

    // Employee desktop 1280 and mobile 390: no counter UI/data.
    await page.setViewportSize(DESKTOP);
    await page.context().clearCookies();
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoSchedule(page, weekStart, digiparkId);
    await expect(page.locator("main")).not.toContainText(/\d+\.\d{2} hrs/);
    await expect(page.locator('[data-testid="employee-hours"]')).toHaveCount(0);
    await expect(page.locator("[data-hours]")).toHaveCount(0);
    await expect(page.locator('[data-testid="employee-list"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, "employee desktop schedule no counter");

    await page.setViewportSize(MOBILE);
    await gotoSchedule(page, weekStart, digiparkId);
    await expect(page.locator("main")).not.toContainText(/\d+\.\d{2} hrs/);
    await expect(page.locator('[data-testid="employee-hours"]')).toHaveCount(0);
    await expect(page.locator("[data-hours]")).toHaveCount(0);
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-57 manager locations UI/API: single Digipark Sydney baseline, RBAC/errors unchanged, desktop Settings add/edit/use in Schedule/Staff, in-use delete rejected, mobile add/edit/delete and cleanup", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const anon = newClient();
  const employee = await employeeClient("owen@kestrel.test");
  const baselineId = requireSeededLocationId(dir, "Digipark Sydney");
  const soraId = dir.staffId("sora@kestrel.test");
  const suffix = uniqueSuffix();
  const desktopName = `Phase13 UI Location ${suffix}`;
  const mobileName = `Phase13 Mobile Location ${suffix}`;
  let desktopLocationId: number | null = null;
  let mobileLocationId: number | null = null;
  let soraMoved = false;
  try {
    const initial = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
      Record<string, any>
    >;
    expect(
      initial.map((location) => ({ id: Number(location.id), name: String(location.name) })),
      "fresh baseline must be exactly one Digipark Sydney location",
    ).toEqual([{ id: 1, name: "Digipark Sydney" }]);

    // RBAC unchanged: unauthenticated 401, employee 403 on mutations; GET authenticated.
    expect((await manager.get("/api/locations")).status).toBe(200);
    expectJsonError(await anon.get("/api/locations"), 401);
    expectJsonError(await anon.post("/api/locations", { data: { name: "No Auth" } }), 401);
    expectJsonError(await anon.patch(`/api/locations/${baselineId}`, { data: { name: "No" } }), 401);
    expectJsonError(await anon.delete(`/api/locations/${baselineId}`), 401);
    expectJsonError(
      await employee.post("/api/locations", { data: { name: "Employee Location" } }),
      403,
    );
    expectJsonError(
      await employee.patch(`/api/locations/${baselineId}`, { data: { name: "Employee Edit" } }),
      403,
    );
    expectJsonError(await employee.delete(`/api/locations/${baselineId}`), 403);
    // Validation and error shapes unchanged.
    expectJsonError(await manager.post("/api/locations", { data: { name: "" } }), 400);
    expectJsonError(await manager.post("/api/locations", { data: { name: "   " } }), 400);
    expectJsonError(
      await manager.post("/api/locations", { data: { name: "Bad Field", extra: true } }),
      400,
    );
    expectJsonError(await manager.patch("/api/locations/abc", { data: { name: "Bad id" } }), 400);
    expectJsonError(await manager.patch("/api/locations/999999", { data: { name: "Ghost" } }), 404);
    expectJsonError(await manager.delete("/api/locations/999999"), 404);
    expectJsonError(await manager.delete(`/api/locations/${baselineId}`), 409);
    const afterReject = expectJsonContent(await manager.get("/api/locations"), 200)
      .locations as Array<Record<string, any>>;
    expect(afterReject.map((location) => location.name)).toEqual(["Digipark Sydney"]);

    // Desktop Settings -> Locations add/edit/persist/reload.
    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await page.goto("/settings");
    const locationsTab = page
      .getByRole("tab", { name: /^locations$/i })
      .or(page.getByRole("link", { name: /^locations$/i }))
      .or(page.getByRole("button", { name: /^locations$/i }))
      .first();
    await locationsTab.click();
    await expect(
      page.locator("[data-location-row]").filter({ hasText: "Digipark Sydney" }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^add location$/i }).click();
    await page.getByLabel(/^name$/i).fill(desktopName);
    await page.getByLabel(/^address$/i).fill("5 Phase13 St");
    await page.getByLabel(/^state$/i).fill("NSW");
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/locations") && res.request().method() === "POST",
      ),
      page.getByRole("button", { name: /^save location$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    desktopLocationId = Number((await createRes.json()).location.id);
    const desktopRow = page.locator("[data-location-row]").filter({ hasText: desktopName });
    await expect(desktopRow).toBeVisible();
    await expect(desktopRow).toContainText("5 Phase13 St");

    await page.reload();
    await locationsTab.click();
    const reloadedRow = page.locator("[data-location-row]").filter({ hasText: desktopName });
    await expect(reloadedRow).toBeVisible();
    await reloadedRow.getByRole("button", { name: /^edit$/i }).click();
    await page.getByLabel(/^address$/i).fill("6 Phase13 St");
    const [editRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/locations/${desktopLocationId}`) &&
          res.request().method() === "PATCH",
      ),
      page.getByRole("button", { name: /^save location$/i }).click(),
    ]);
    expect(editRes.status()).toBe(200);
    await expect(reloadedRow).toContainText("6 Phase13 St");
    const savedLocations = expectJsonContent(await manager.get("/api/locations"), 200)
      .locations as Array<Record<string, any>>;
    const savedDesktop = savedLocations.find(
      (location) => Number(location.id) === desktopLocationId,
    );
    expect(savedDesktop).toMatchObject({
      id: desktopLocationId,
      name: desktopName,
      address: "6 Phase13 St",
      state: "NSW",
    });

    // New location appears in Schedule location filter + ShiftDialog location select.
    const weekStart = weekStartOf("2031-09-10");
    await gotoSchedule(page, weekStart, baselineId);
    const scheduleLocationSelect = page
      .locator('[data-testid="schedule-toolbar"]')
      .getByLabel(/^location$/i);
    const scheduleOptions = await scheduleLocationSelect.locator("option").allInnerTexts();
    expect(scheduleOptions).toContain("Digipark Sydney");
    expect(scheduleOptions).toContain(desktopName);
    await page.getByRole("button", { name: /^add shift$/i }).click();
    const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    const dialogLocationOptions = await addDialog.getByLabel(/^location$/i).locator("option").allInnerTexts();
    expect(dialogLocationOptions).toContain(desktopName);
    await addDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addDialog).toHaveCount(0);

    // Staff primary-location select includes the new location.
    await page.goto("/staff");
    await page.getByRole("button", { name: /add staff/i }).first().click();
    const staffLocationSelect = page.getByLabel(/primary location/i);
    await expect(staffLocationSelect).toBeVisible();
    const staffLocationOptions = await staffLocationSelect.locator("option").allInnerTexts();
    expect(staffLocationOptions).toContain("Digipark Sydney");
    expect(staffLocationOptions).toContain(desktopName);
    await page.getByRole("button", { name: /^cancel$/i }).first().click();

    // In-use delete rejected without orphans; restore Sora then delete unused via UI.
    const moveSora = await manager.patch(`/api/staff/${soraId}`, {
      data: { primaryLocationId: desktopLocationId },
    });
    expectJsonContent(moveSora, 200);
    soraMoved = true;
    await page.goto("/settings");
    const locationsTabAgain = page
      .getByRole("tab", { name: /^locations$/i })
      .or(page.getByRole("link", { name: /^locations$/i }))
      .or(page.getByRole("button", { name: /^locations$/i }))
      .first();
    await locationsTabAgain.click();
    const inUseRow = page.locator("[data-location-row]").filter({ hasText: desktopName });
    await expect(inUseRow).toBeVisible();
    const releaseDialog = registerDialogAccept(page);
    try {
      const [rejectDelete] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/locations/${desktopLocationId}`) &&
            res.request().method() === "DELETE",
        ),
        inUseRow.getByRole("button", { name: /^delete$/i }).click(),
      ]);
      expect(rejectDelete.status()).toBe(409);
    } finally {
      releaseDialog();
    }
    await expect(inUseRow, "in-use location must remain after 409").toBeVisible();
    await expect(page.getByRole("alert")).toBeVisible();
    const staffAfterReject = expectJsonContent(
      await manager.get(`/api/staff?q=${encodeURIComponent("sora@kestrel.test")}`),
      200,
    ).staff as Array<Record<string, any>>;
    expect(Number(staffAfterReject[0].primaryLocationId)).toBe(desktopLocationId);

    const restoreSora = await manager.patch(`/api/staff/${soraId}`, {
      data: { primaryLocationId: baselineId },
    });
    expectJsonContent(restoreSora, 200);
    soraMoved = false;
    const deleteAccept = registerDialogAccept(page);
    try {
      const [deleteRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/locations/${desktopLocationId}`) &&
            res.request().method() === "DELETE",
        ),
        inUseRow.getByRole("button", { name: /^delete$/i }).click(),
      ]);
      expect(deleteRes.status()).toBe(200);
    } finally {
      deleteAccept();
    }
    await expect(inUseRow).toHaveCount(0);
    desktopLocationId = null;
    await expectNoHorizontalOverflow(page, "desktop 1280 settings locations");

    // Manager mobile 390: Settings -> Locations add/edit/delete temp location.
    await page.setViewportSize(MOBILE);
    await page.goto("/settings");
    const mobileLocationsTab = page
      .getByRole("tab", { name: /^locations$/i })
      .or(page.getByRole("link", { name: /^locations$/i }))
      .or(page.getByRole("button", { name: /^locations$/i }))
      .first();
    await mobileLocationsTab.click();
    await expect(
      page.locator("[data-location-row]").filter({ hasText: "Digipark Sydney" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /^add location$/i }).click();
    await page.getByLabel(/^name$/i).fill(mobileName);
    await page.getByLabel(/^address$/i).fill("7 Mobile St");
    await page.getByLabel(/^state$/i).fill("VIC");
    const [mobileCreate] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/locations") && res.request().method() === "POST",
      ),
      page.getByRole("button", { name: /^save location$/i }).click(),
    ]);
    expect(mobileCreate.status()).toBe(201);
    mobileLocationId = Number((await mobileCreate.json()).location.id);
    const mobileRow = page.locator("[data-location-row]").filter({ hasText: mobileName });
    await expect(mobileRow).toBeVisible();
    await mobileRow.getByRole("button", { name: /^edit$/i }).click();
    await page.getByLabel(/^address$/i).fill("8 Mobile St");
    const [mobileEdit] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/locations/${mobileLocationId}`) &&
          res.request().method() === "PATCH",
      ),
      page.getByRole("button", { name: /^save location$/i }).click(),
    ]);
    expect(mobileEdit.status()).toBe(200);
    await expect(mobileRow).toContainText("8 Mobile St");
    const mobileDeleteAccept = registerDialogAccept(page);
    try {
      const [mobileDelete] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/locations/${mobileLocationId}`) &&
            res.request().method() === "DELETE",
        ),
        mobileRow.getByRole("button", { name: /^delete$/i }).click(),
      ]);
      expect(mobileDelete.status()).toBe(200);
    } finally {
      mobileDeleteAccept();
    }
    await expect(mobileRow).toHaveCount(0);
    mobileLocationId = null;
    await expectNoHorizontalOverflow(page, "manager mobile 390 settings locations");

    const finalLocations = expectJsonContent(await manager.get("/api/locations"), 200)
      .locations as Array<Record<string, any>>;
    expect(
      finalLocations.map((location) => ({ id: Number(location.id), name: String(location.name) })),
      "cleanup must restore the single Digipark Sydney baseline",
    ).toEqual([{ id: 1, name: "Digipark Sydney" }]);
  } finally {
    if (soraMoved) {
      await manager
        .patch(`/api/staff/${soraId}`, { data: { primaryLocationId: baselineId } })
        .catch(() => null);
    }
    await deleteLocationQuietly(manager, desktopLocationId);
    await deleteLocationQuietly(manager, mobileLocationId);
    await manager
      .patch(`/api/staff/${soraId}`, { data: { primaryLocationId: baselineId } })
      .catch(() => null);
  }
});
