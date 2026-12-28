/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Locator, type Page } from "@playwright/test";
import { newClient, type HttpClient } from "./support/http";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { execSql, queryAll, queryOne, withDb } from "./support/db";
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

// Phase 12 AC-51..AC-54: fixed six shift areas + inline manager area
// add/delete with atomic reassignment synced with Settings; manager-only
// daily/weekly schedule cost on desktop (1280) and mobile (390); desktop
// left employee list drag-and-drop assignment (open/filled/empty targets with
// overwrite confirmation) plus accessible Assign fallback on desktop and
// manager mobile.

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

const AREA_DEFAULTS = [
  { name: "Manager/Supervisor", colour: "#40406d" },
  { name: "Retail", colour: "#ba4993" },
  { name: "Birthday Party", colour: "#d97706" },
  { name: "Reception and 7D Cinema", colour: "#108f6e" },
  { name: "Guest Experience", colour: "#1f77bc" },
  { name: "7D", colour: "#7c3aed" },
] as const;

const LEGACY_AREAS = ["Floor Lead", "Guest Desk", "Reception", "Kitchen"] as const;

const SEED_STAFF_COUNTS: Record<string, number> = {
  "Manager/Supervisor": 3,
  Retail: 2,
  "Birthday Party": 0,
  "Reception and 7D Cinema": 1,
  "Guest Experience": 3,
  "7D": 0,
};

function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function hexToRgb(hex: string): string {
  const value = hex.replace("#", "");
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

function formatAud(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  const fraction = String(abs % 100).padStart(2, "0");
  return `${sign}$${whole}.${fraction}`;
}

function formatShiftDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

async function expectTouchTarget(locator: Locator, label: string, min = 40): Promise<void> {
  await expect(locator, `${label} must be visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} must render`).not.toBeNull();
  expect(box!.width, `${label} touch target width must be >= ${min}px`).toBeGreaterThanOrEqual(min);
  expect(box!.height, `${label} touch target height must be >= ${min}px`).toBeGreaterThanOrEqual(min);
}

async function expectDialogFits(dialog: Locator, label: string, viewportWidth: number): Promise<void> {
  await expect(dialog, `${label} must be visible`).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box, `${label} must have a bounding box`).not.toBeNull();
  expect(box!.x, `${label} left edge`).toBeGreaterThanOrEqual(0);
  expect(box!.width, `${label} width must fit ${viewportWidth}px`).toBeLessThanOrEqual(viewportWidth);
  expect(box!.x + box!.width, `${label} right edge`).toBeLessThanOrEqual(viewportWidth + 1);
}

async function assertSeededAreasApi(manager: HttpClient): Promise<void> {
  const res = await manager.get("/api/areas");
  const body = expectJsonContent(res, 200);
  const areas = body.areas as Array<Record<string, any>>;
  const names = areas.map((area) => String(area.name));
  for (const legacy of LEGACY_AREAS) {
    expect(names, `legacy area ${legacy} must not exist`).not.toContain(legacy);
  }
  for (const expected of AREA_DEFAULTS) {
    const row = areas.find((area) => area.name === expected.name);
    expect(row, `seeded area ${expected.name} must exist`).toBeTruthy();
    expect(String(row!.colour).toLowerCase(), `area ${expected.name} colour`).toBe(expected.colour);
  }
  const defaultRows = areas.filter((area) =>
    AREA_DEFAULTS.some((expected) => expected.name === area.name),
  );
  expect(
    defaultRows.map((area) => String(area.name)),
    "six default areas must be present in seed order",
  ).toEqual(AREA_DEFAULTS.map((area) => area.name));
}

interface AreaFixture {
  userId: number;
  shiftId: number;
  clockId: number;
  timesheetId: number;
  email: string;
}

function insertAreaFixture(input: {
  areaId: number;
  locationId: number;
  shiftDate: string;
  active?: boolean;
  withUsage?: boolean;
  firstName?: string;
  lastName?: string;
  startTime?: string;
  endTime?: string;
}): AreaFixture {
  const email = `phase12.fixture.${uniqueSuffix()}@kestrel.test`;
  const now = new Date().toISOString();
  return withDb((db) => {
    const userResult = db
      .prepare(
        "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, 'employee', ?, ?, ?)",
      )
      .run(email, "scrypt$fixture", input.active === false ? 0 : 1, now, now);
    const userId = Number(userResult.lastInsertRowid);
    db.prepare(
      `INSERT INTO employee_profiles
         (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
          primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
       VALUES (?, ?, ?, ?, '', 'casual', '2026-12-28', ?, ?, 3000, 0, 0)`,
    ).run(
      userId,
      input.firstName ?? "Phase12",
      input.lastName ?? "Fixture",
      input.firstName ?? "Phase12",
      input.locationId,
      input.areaId,
    );
    let shiftId = 0;
    let clockId = 0;
    let timesheetId = 0;
    if (input.withUsage !== false) {
      const shiftResult = db
        .prepare(
          `INSERT INTO shifts
             (employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
              notes, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, 'phase12 fixture shift', 'published', ?, ?)`,
        )
        .run(
          userId,
          input.locationId,
          input.areaId,
          input.shiftDate,
          input.startTime ?? "09:00",
          input.endTime ?? "11:00",
          now,
          now,
        );
      shiftId = Number(shiftResult.lastInsertRowid);
      const clockResult = db
        .prepare(
          `INSERT INTO clock_sessions
             (employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'phase12 fixture clock', ?, ?)`,
        )
        .run(userId, shiftId, input.locationId, input.areaId, now, now, now, now);
      clockId = Number(clockResult.lastInsertRowid);
      const timesheetResult = db
        .prepare(
          `INSERT INTO timesheet_entries
             (employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
              break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 120, 'phase12 fixture timesheet', 'pending', 'clock', ?, ?)`,
        )
        .run(
          userId,
          shiftId,
          input.locationId,
          input.areaId,
          input.shiftDate,
          now,
          now,
          now,
          now,
        );
      timesheetId = Number(timesheetResult.lastInsertRowid);
    }
    return { userId, shiftId, clockId, timesheetId, email };
  });
}

function removeAreaFixture(fixture: AreaFixture): void {
  execSql("DELETE FROM timesheet_entries WHERE id = ?", fixture.timesheetId);
  execSql("DELETE FROM clock_sessions WHERE id = ?", fixture.clockId);
  execSql("DELETE FROM shifts WHERE id = ?", fixture.shiftId);
  execSql("DELETE FROM employee_profiles WHERE user_id = ?", fixture.userId);
  execSql("DELETE FROM users WHERE id = ?", fixture.userId);
}

function countAreaRefs(areaId: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const table of ["employee_profiles", "shifts", "clock_sessions", "timesheet_entries"]) {
    const row = queryOne(`SELECT COUNT(*) AS count FROM ${table} WHERE area_id = ?`, areaId);
    out[table] = Number(row?.count ?? 0);
  }
  return out;
}

async function deleteAreaQuietly(manager: HttpClient, areaId: number | null | undefined): Promise<void> {
  if (!areaId) return;
  try {
    await manager.delete(`/api/areas/${areaId}`);
  } catch {
    // Cleanup is best effort; in-use leftovers are removed after fixtures.
  }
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
  await expect(page.locator('[data-testid="schedule-toolbar"]')).toBeVisible();
}

async function ensureManagePanel(page: Page): Promise<Locator> {
  const panel = page.locator('[data-testid="manage-areas-panel"]');
  if (!(await panel.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
  }
  await expect(panel).toBeVisible();
  return panel;
}

function areaId(dir: Awaited<ReturnType<typeof loadDirectory>>, name: string): number {
  return dir.areaId(name);
}

test("AC-51/AC-52 API: six seeded areas and usage counts, manager area CRUD/validation/duplicates, RBAC, delete-with-reassignment and zero-change rejections", async () => {
  const manager = await managerClient();
  const employee = await employeeClient("owen@kestrel.test");
  const anon = newClient();
  await assertSeededAreasApi(manager);

  const createdIds: number[] = [];
  let fixture: AreaFixture | null = null;
  let areaAId: number | null = null;
  let areaBId: number | null = null;
  try {
    const initial = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
      Record<string, any>
    >;
    expect(initial, "fresh seeded manager GET /api/areas must return exactly six areas").toHaveLength(6);
    for (const area of initial) {
      for (const field of ["staffCount", "shiftCount", "clockSessionCount", "timesheetEntryCount"]) {
        expect(typeof area[field], `manager GET /api/areas area ${area.name} ${field}`).toBe("number");
        expect(Number.isInteger(area[field]), `${field} must be an integer`).toBe(true);
        expect(Number(area[field]), `${field} must be >= 0`).toBeGreaterThanOrEqual(0);
      }
      expect(Number(area.staffCount)).toBe(SEED_STAFF_COUNTS[String(area.name)]);
    }

    const employeeAreasRes = await employee.get("/api/areas");
    const employeeAreas = expectJsonContent(employeeAreasRes, 200).areas as Array<Record<string, any>>;
    expect(employeeAreas).toHaveLength(6);
    for (const area of employeeAreas) {
      expect(Object.keys(area).sort(), "employee /api/areas shape must stay { id, name, colour }").toEqual([
        "colour",
        "id",
        "name",
      ]);
    }

    // Unauthenticated 401 and employee 403 on all mutations (no data change).
    for (const [method, path, data] of [
      ["GET", "/api/areas", undefined],
      ["POST", "/api/areas", { name: "No Auth Area", colour: "#123456" }],
      ["PATCH", `/api/areas/${initial[0].id}`, { colour: "#000000" }],
      ["DELETE", `/api/areas/${initial[0].id}`, undefined],
    ] as Array<[string, string, unknown?]>) {
      expectJsonError(await anon.request(method, path, { data }), 401);
    }
    for (const [method, path, data] of [
      ["POST", "/api/areas", { name: "Employee Area", colour: "#123456" }],
      ["PATCH", `/api/areas/${initial[0].id}`, { colour: "#000000" }],
      ["DELETE", `/api/areas/${initial[0].id}`, undefined],
    ] as Array<[string, string, unknown?]>) {
      expectJsonError(await employee.request(method, path, { data }), 403);
    }
    expect(expectJsonContent(await manager.get("/api/areas"), 200).areas).toHaveLength(6);

    // Validation + trimmed create + case-insensitive duplicates.
    const suffix = uniqueSuffix();
    const areaAName = `Phase12 API A ${suffix}`;
    const areaBName = `Phase12 API B ${suffix}`;
    const invalidCreates: Array<Record<string, unknown>> = [
      { name: "", colour: "#123456" },
      { name: "   ", colour: "#123456" },
      { name: "a".repeat(121), colour: "#123456" },
      { name: `Bad ${suffix}`, colour: "red" },
      { name: `Bad ${suffix}`, colour: "#12345" },
      { name: `Bad ${suffix}`, colour: "#1234567" },
      { name: `Bad ${suffix}`, colour: "#gggggg" },
      { name: `Unknown field ${suffix}`, colour: "#123456", extra: true },
    ];
    for (const data of invalidCreates) {
      expectJsonError(await manager.post("/api/areas", { data }), 400);
    }
    expectJsonError(
      await manager.post("/api/areas", { data: { name: "  retail ", colour: "#123456" } }),
      409,
    );
    expect(expectJsonContent(await manager.get("/api/areas"), 200).areas).toHaveLength(6);

    const createARes = await manager.post("/api/areas", {
      data: { name: `  ${areaAName}  `, colour: "#AbCdEf" },
    });
    const areaA = expectJsonContent(createARes, 201).area as Record<string, any>;
    areaAId = Number(areaA.id);
    createdIds.push(areaAId);
    expect(areaA.name, "POST /api/areas must trim name").toBe(areaAName);
    expect(String(areaA.colour).toLowerCase(), "POST /api/areas must normalize colour").toBe("#abcdef");

    expectJsonError(
      await manager.post("/api/areas", { data: { name: ` ${areaAName.toLowerCase()} `, colour: "#123456" } }),
      409,
    );
    expectJsonError(
      await manager.patch(`/api/areas/${areaAId}`, { data: { name: "  7D  " } }),
      409,
    );
    expectJsonError(await manager.patch(`/api/areas/${areaAId}`, { data: { colour: "#zzzzzz" } }), 400);
    expectJsonError(await manager.patch(`/api/areas/${areaAId}`, { data: { unknown: 1 } }), 400);
    expectJsonError(await manager.patch("/api/areas/999999", { data: { colour: "#112233" } }), 404);
    const patched = expectJsonContent(
      await manager.patch(`/api/areas/${areaAId}`, {
        data: { name: `  ${areaAName} Renamed  `, colour: "#112233" },
      }),
      200,
    ).area as Record<string, any>;
    expect(patched.name).toBe(`${areaAName} Renamed`);
    expect(String(patched.colour).toLowerCase()).toBe("#112233");

    const createBRes = await manager.post("/api/areas", {
      data: { name: areaBName, colour: "#445566" },
    });
    const areaB = expectJsonContent(createBRes, 201).area as Record<string, any>;
    areaBId = Number(areaB.id);
    createdIds.push(areaBId);

    // Usage counts via all four referencing tables + delete semantics.
    const locations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
      Record<string, any>
    >;
    const kpId = Number(locations.find((location) => location.name === "Digipark Sydney")!.id);
    fixture = insertAreaFixture({
      areaId: areaAId,
      locationId: kpId,
      shiftDate: "2030-06-03",
    });
    const withUsage = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
    const rowA = withUsage.find((area) => Number(area.id) === areaAId)!;
    expect(rowA).toBeTruthy();
    expect(Number(rowA.staffCount)).toBe(1);
    expect(Number(rowA.shiftCount)).toBe(1);
    expect(Number(rowA.clockSessionCount)).toBe(1);
    expect(Number(rowA.timesheetEntryCount)).toBe(1);

    const snapshotRows = () => ({
      a: countAreaRefs(areaAId!),
      b: countAreaRefs(areaBId!),
      names: queryAll("SELECT id, name FROM areas ORDER BY id").map((row) => `${row.id}:${row.name}`),
    });
    const beforeRejections = JSON.stringify(snapshotRows());

    expectJsonError(await manager.delete(`/api/areas/${areaAId}`), 409);
    expect(JSON.stringify(snapshotRows()), "409 in-use delete must change no rows").toBe(beforeRejections);
    for (const [query, status] of [
      ["?replacementAreaId=abc", 400],
      ["?replacementAreaId=0", 400],
      [`?replacementAreaId=${areaAId}`, 400],
      ["?replacementAreaId=999999", 404],
    ] as Array<[string, number]>) {
      expectJsonError(await manager.delete(`/api/areas/${areaAId}${query}`), status);
      expect(JSON.stringify(snapshotRows()), `rejected replacement ${query} must change no rows`).toBe(
        beforeRejections,
      );
    }

    const replaceRes = await manager.delete(
      `/api/areas/${areaAId}?replacementAreaId=${areaBId}`,
    );
    const replaced = expectJsonContent(replaceRes, 200);
    expect(replaced).toMatchObject({
      ok: true,
      deletedAreaId: areaAId,
      replacementAreaId: areaBId,
      moved: { staffCount: 1, shiftCount: 1, clockSessionCount: 1, timesheetEntryCount: 1 },
    });
    expect(countAreaRefs(areaAId)).toEqual({
      employee_profiles: 0,
      shifts: 0,
      clock_sessions: 0,
      timesheet_entries: 0,
    });
    expect(countAreaRefs(areaBId)).toEqual({
      employee_profiles: 1,
      shifts: 1,
      clock_sessions: 1,
      timesheet_entries: 1,
    });
    expectJsonError(await manager.delete(`/api/areas/${areaAId}`), 404);
    const afterReplace = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<
      Record<string, any>
    >;
    expect(afterReplace.some((area) => Number(area.id) === areaAId)).toBe(false);
    const rowB = afterReplace.find((area) => Number(area.id) === areaBId)!;
    expect(Number(rowB.staffCount)).toBe(1);
    expect(Number(rowB.shiftCount)).toBe(1);
    expect(Number(rowB.clockSessionCount)).toBe(1);
    expect(Number(rowB.timesheetEntryCount)).toBe(1);
    createdIds.splice(createdIds.indexOf(areaAId), 1);
    areaAId = null;

    // Remove fixture rows; B becomes unused and deletes directly with zero moved counts.
    removeAreaFixture(fixture);
    fixture = null;
    const unusedDelete = expectJsonContent(await manager.delete(`/api/areas/${areaBId}`), 200);
    expect(unusedDelete).toMatchObject({
      ok: true,
      deletedAreaId: areaBId,
      replacementAreaId: null,
      moved: { staffCount: 0, shiftCount: 0, clockSessionCount: 0, timesheetEntryCount: 0 },
    });
    createdIds.splice(createdIds.indexOf(areaBId), 1);
    areaBId = null;
    expect(expectJsonContent(await manager.get("/api/areas"), 200).areas).toHaveLength(6);
  } finally {
    if (fixture) removeAreaFixture(fixture);
    for (const id of createdIds) await deleteAreaQuietly(manager, id);
  }
});

test("AC-51/AC-52 UI desktop 1280: six bands in order, inline Manage shift areas add/delete unused and in-use move synced with Settings", async ({
  page,
}) => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-01-09");
  const locationKp = dir.locationId("Digipark Sydney");

  const suffix = uniqueSuffix();
  const addedAreaName = `Phase12 UI Area ${suffix}`;
  const areaAName = `Phase12 UI InUse A ${suffix}`;
  const areaBName = `Phase12 UI Repl B ${suffix}`;
  const createdIds: number[] = [];
  let fixture: AreaFixture | null = null;
  let areaAId: number | null = null;
  let areaBId: number | null = null;
  try {
    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);

    const bands = page.locator('[data-testid="area-band"]');
    await expect(bands).toHaveCount(6);
    for (let index = 0; index < AREA_DEFAULTS.length; index += 1) {
      await expect(bands.nth(index)).toContainText(AREA_DEFAULTS[index].name);
    }
    for (const legacy of LEGACY_AREAS) {
      await expect(
        page.locator('[data-testid="area-band"] .hl-area-pill').filter({
          hasText: new RegExp(`^${legacy}$`),
        }),
      ).toHaveCount(0);
    }
    for (let index = 0; index < AREA_DEFAULTS.length; index += 1) {
      const expected = AREA_DEFAULTS[index];
      const band = bands.nth(index);
      const pillColour = await band.locator(".hl-area-pill").evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(pillColour, `area band ${expected.name} pill colour`).toBe(hexToRgb(expected.colour));
    }

    const manageButton = page.getByRole("button", { name: /^manage shift areas$/i });
    await expect(manageButton).toBeVisible();
    await manageButton.click();
    const panel = page.locator('[data-testid="manage-areas-panel"]');
    await expect(panel).toBeVisible();
    const rows = panel.locator('[data-testid="manage-area-row"]');
    await expect(rows).toHaveCount(6);
    const retailRow = rows.filter({ hasText: "Retail" }).first();
    await expect(retailRow).toHaveAttribute("data-staff-count", "2");
    await expect(retailRow).toContainText(/Staff:\s*2/);
    await expect(retailRow).toContainText(/Shifts:\s*\d+/);
    await expect(retailRow).toContainText(/Clock sessions:\s*\d+/);
    await expect(retailRow).toContainText(/Timesheets:\s*\d+/);

    // Inline add: validation/duplicate error alert, then valid create appears in panel + bands + ShiftDialog.
    await panel.getByRole("button", { name: /^add area$/i }).click();
    const addForm = page.locator('[data-testid="manage-area-form"]');
    await expect(addForm).toBeVisible();
    await expect(addForm).toHaveAttribute("aria-label", /add area form/i);
    await addForm.getByLabel(/^name$/i).fill("  retail  ");
    await addForm.getByLabel(/^colour$/i).fill("#123456");
    await addForm.getByRole("button", { name: /^save area$/i }).click();
    await expect(addForm.getByRole("alert")).toBeVisible();
    await expect(rows).toHaveCount(6);
    await addForm.getByLabel(/^name$/i).fill(`  ${addedAreaName}  `);
    await addForm.getByLabel(/^colour$/i).fill("#A1B2C3");
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/areas") && res.request().method() === "POST",
      ),
      addForm.getByRole("button", { name: /^save area$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    const createdArea = (await createRes.json()).area;
    createdIds.push(Number(createdArea.id));
    await expect(addForm).toHaveCount(0);
    await expect(panel.locator('[data-testid="manage-area-row"]').filter({ hasText: addedAreaName })).toBeVisible();
    await expect(bands).toHaveCount(7);
    await expect(bands.filter({ hasText: addedAreaName })).toBeVisible();

    await page.getByRole("button", { name: /^add shift$/i }).click();
    const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    const dialogAreaOptions = await addDialog.getByLabel(/^area$/i).locator("option").allInnerTexts();
    expect(dialogAreaOptions).toContain(addedAreaName);
    await addDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addDialog).toHaveCount(0);

    await page.reload();
    await expect(page.locator('[data-testid="area-band"]').filter({ hasText: addedAreaName })).toBeVisible();

    // Synced with Settings -> Areas (row + usage attributes).
    await page.goto("/settings");
    await page.getByRole("tab", { name: /^areas$/i }).click();
    const settingsRow = page.locator("[data-area-row]").filter({ hasText: addedAreaName }).first();
    await expect(settingsRow).toBeVisible();
    await expect(settingsRow).toHaveAttribute("data-staff-count", "0");
    await expect(settingsRow).toHaveAttribute("data-shift-count", "0");
    await expect(settingsRow).toHaveAttribute("data-clock-session-count", "0");
    await expect(settingsRow).toHaveAttribute("data-timesheet-entry-count", "0");
    await expect(settingsRow).toContainText(/Staff:\s*0/);

    // Unused delete from Schedule: Escape/Cancel zero requests; Confirm deletes and persists.
    await gotoSchedule(page, weekStart, locationKp);
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
    await expect(panel).toBeVisible();
    let areaDeleteRequests = 0;
    page.on("request", (request) => {
      if (request.method() === "DELETE" && request.url().includes("/api/areas/")) areaDeleteRequests += 1;
    });
    const unusedRow = panel.locator('[data-testid="manage-area-row"]').filter({ hasText: addedAreaName }).first();
    await unusedRow.getByRole("button", { name: /^delete$/i }).click();
    let deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toContainText(addedAreaName);
    await page.keyboard.press("Escape");
    await expect(deleteDialog).toHaveCount(0);
    expect(areaDeleteRequests, "Escape on Delete area must send no request").toBe(0);
    await unusedRow.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await deleteDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(deleteDialog).toHaveCount(0);
    expect(areaDeleteRequests, "Cancel on Delete area must send no request").toBe(0);
    await unusedRow.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    const [unusedDeleteRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/areas/${createdArea.id}`) && res.request().method() === "DELETE",
      ),
      deleteDialog.getByRole("button", { name: /^confirm delete$/i }).click(),
    ]);
    expect(unusedDeleteRes.status()).toBe(200);
    await expect(deleteDialog).toHaveCount(0);
    await ensureManagePanel(page);
    await expect(panel.locator('[data-testid="manage-area-row"]').filter({ hasText: addedAreaName })).toHaveCount(0);
    await expect(page.locator('[data-testid="area-band"]').filter({ hasText: addedAreaName })).toHaveCount(0);
    createdIds.splice(createdIds.indexOf(Number(createdArea.id)), 1);
    await page.reload();
    await expect(page.locator('[data-testid="area-band"]').filter({ hasText: addedAreaName })).toHaveCount(0);
    await page.goto("/settings");
    await page.getByRole("tab", { name: /^areas$/i }).click();
    await expect(page.locator("[data-area-row]").filter({ hasText: addedAreaName })).toHaveCount(0);

    // In-use replacement flow on Schedule with fixture rows in all four referencing tables.
    const createA = await manager.post("/api/areas", { data: { name: areaAName, colour: "#223344" } });
    const areaA = expectJsonContent(createA, 201).area;
    areaAId = Number(areaA.id);
    createdIds.push(areaAId);
    const createB = await manager.post("/api/areas", { data: { name: areaBName, colour: "#556677" } });
    const areaB = expectJsonContent(createB, 201).area;
    areaBId = Number(areaB.id);
    createdIds.push(areaBId);
    fixture = insertAreaFixture({
      areaId: areaAId,
      locationId: locationKp,
      shiftDate: weekStart,
    });
    await gotoSchedule(page, weekStart, locationKp);
    await expect(page.locator('[data-testid="area-band"]').filter({ hasText: areaAName })).toBeVisible();
    const fixtureBlock = page.locator(`[data-testid="shift-block"][data-shift-id="${fixture.shiftId}"]`);
    await expect(fixtureBlock).toBeVisible();
    await expect(
      page.locator(`[data-testid="area-band"][data-area-id="${areaAId}"] [data-testid="shift-block"][data-shift-id="${fixture.shiftId}"]`),
    ).toBeVisible();
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
    const rowA = panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaAId}"]`);
    await expect(rowA).toHaveAttribute("data-staff-count", "1");
    await expect(rowA).toHaveAttribute("data-shift-count", "1");
    await expect(rowA).toHaveAttribute("data-clock-session-count", "1");
    await expect(rowA).toHaveAttribute("data-timesheet-entry-count", "1");
    await expect(rowA).toContainText(/Staff:\s*1/);
    await expect(rowA).toContainText(/Shifts:\s*1/);
    await rowA.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toContainText(areaAName);
    await expect(deleteDialog).toContainText(/Staff:\s*1/);
    const replacementSelect = deleteDialog.getByLabel(/^replacement area$/i);
    await expect(replacementSelect).toBeVisible();
    const optionLabels = await replacementSelect.locator("option").allInnerTexts();
    expect(optionLabels).not.toContain(areaAName);
    expect(optionLabels).toContain(areaBName);
    const confirmDelete = deleteDialog.getByRole("button", { name: /^confirm delete$/i });
    await expect(confirmDelete).toBeDisabled();
    await replacementSelect.selectOption({ label: areaBName });
    await expect(confirmDelete).toBeEnabled();
    const [replaceDeleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/areas/${areaAId}`) &&
          res.url().includes(`replacementAreaId=${areaBId}`) &&
          res.request().method() === "DELETE",
      ),
      confirmDelete.click(),
    ]);
    expect(replaceDeleteRes.status()).toBe(200);
    await expect(deleteDialog).toHaveCount(0);
    await ensureManagePanel(page);
    await expect(panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaAId}"]`)).toHaveCount(0);
    const rowB = panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaBId}"]`);
    await expect(rowB).toHaveAttribute("data-staff-count", "1");
    await expect(rowB).toHaveAttribute("data-shift-count", "1");
    await expect(rowB).toHaveAttribute("data-clock-session-count", "1");
    await expect(rowB).toHaveAttribute("data-timesheet-entry-count", "1");
    await expect(page.locator(`[data-testid="area-band"][data-area-id="${areaAId}"]`)).toHaveCount(0);
    await expect(
      page.locator(`[data-testid="area-band"][data-area-id="${areaBId}"] [data-testid="shift-block"][data-shift-id="${fixture.shiftId}"]`),
    ).toBeVisible();
    expect(countAreaRefs(areaBId)).toEqual({
      employee_profiles: 1,
      shifts: 1,
      clock_sessions: 1,
      timesheet_entries: 1,
    });
    createdIds.splice(createdIds.indexOf(areaAId), 1);
    areaAId = null;

    await page.goto("/settings");
    await page.getByRole("tab", { name: /^areas$/i }).click();
    await expect(page.locator("[data-area-row]").filter({ hasText: areaAName })).toHaveCount(0);
    const settingsB = page.locator("[data-area-row]").filter({ hasText: areaBName }).first();
    await expect(settingsB).toBeVisible();
    await expect(settingsB).toHaveAttribute("data-staff-count", "1");
    await expect(settingsB).toContainText(/Staff:\s*1/);

    // Settings -> Areas uses the same replacement-aware Delete area dialog.
    const managerSupervisorId = areaId(dir, "Manager/Supervisor");
    await settingsB.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog).toContainText(areaBName);
    await expect(deleteDialog).toContainText(/Staff:\s*1/);
    await deleteDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(deleteDialog).toHaveCount(0);
    await expect(settingsB).toBeVisible();
    await settingsB.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await deleteDialog
      .getByLabel(/^replacement area$/i)
      .selectOption({ label: "Manager/Supervisor" });
    const [settingsReplaceRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/areas/${areaBId}`) &&
          res.url().includes(`replacementAreaId=${managerSupervisorId}`) &&
          res.request().method() === "DELETE",
      ),
      deleteDialog.getByRole("button", { name: /^confirm delete$/i }).click(),
    ]);
    expect(settingsReplaceRes.status()).toBe(200);
    await expect(deleteDialog).toHaveCount(0);
    await expect(page.locator("[data-area-row]").filter({ hasText: areaBName })).toHaveCount(0);
    const movedSettingsRow = page
      .locator(`[data-area-row][data-area-id="${managerSupervisorId}"]`)
      .first();
    await expect(movedSettingsRow).toHaveAttribute("data-staff-count", "4");
    await expect(movedSettingsRow).toHaveAttribute("data-shift-count", "1");
    createdIds.splice(createdIds.indexOf(areaBId), 1);
    areaBId = null;

    // Cleanup fixture rows moved to Manager/Supervisor.
    removeAreaFixture(fixture);
    fixture = null;
    await expectNoHorizontalOverflow(page, "desktop schedule/settings after area management");
  } finally {
    if (fixture) removeAreaFixture(fixture);
    for (const id of createdIds) await deleteAreaQuietly(manager, id);
  }
});

test("AC-52 UI mobile 390: Manage shift areas add/duplicate alert/delete unused and in-use replacement dialog, touch targets, no overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-02-06");
  const locationKp = dir.locationId("Digipark Sydney");
  const suffix = uniqueSuffix();
  const newAreaName = `Phase12 Mobile Area ${suffix}`;
  const areaAName = `Phase12 Mobile A ${suffix}`;
  const areaBName = `Phase12 Mobile B ${suffix}`;
  const createdIds: number[] = [];
  let fixture: AreaFixture | null = null;
  let areaAId: number | null = null;
  let areaBId: number | null = null;
  try {
    await page.setViewportSize(MOBILE);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);
    await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile schedule initial");

    // Mobile day-view area bands for all six seeded areas in seed order.
    const bandLabels = await page
      .locator('[data-testid="mobile-schedule"] section[aria-label]')
      .evaluateAll((sections) =>
        sections
          .map((section) => section.getAttribute("aria-label") ?? "")
          .filter((label) => ["Manager/Supervisor", "Retail", "Birthday Party", "Reception and 7D Cinema", "Guest Experience", "7D"].includes(label)),
      );
    expect(bandLabels).toEqual(AREA_DEFAULTS.map((area) => area.name));

    const manageButton = page.getByRole("button", { name: /^manage shift areas$/i });
    await expectTouchTarget(manageButton, "Manage shift areas");
    await manageButton.click();
    const panel = page.locator('[data-testid="manage-areas-panel"]');
    await expect(panel).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile manage areas panel");
    await expect(panel.locator('[data-testid="manage-area-row"]')).toHaveCount(6);

    await panel.getByRole("button", { name: /^add area$/i }).click();
    const form = page.locator('[data-testid="manage-area-form"]');
    await expect(form).toBeVisible();
    await expectTouchTarget(form.getByLabel(/^name$/i), "Area name input");
    await expectTouchTarget(form.getByLabel(/^colour$/i), "Area colour input");
    await expectTouchTarget(form.getByRole("button", { name: /^save area$/i }), "Save area");
    await form.getByLabel(/^name$/i).fill("  7d  ");
    await form.getByLabel(/^colour$/i).fill("#123456");
    await form.getByRole("button", { name: /^save area$/i }).click();
    await expect(form.getByRole("alert")).toBeVisible();
    await form.getByLabel(/^name$/i).fill(newAreaName);
    await form.getByLabel(/^colour$/i).fill("#abcdef");
    const [createRes] = await Promise.all([
      page.waitForResponse((res) => res.url().endsWith("/api/areas") && res.request().method() === "POST"),
      form.getByRole("button", { name: /^save area$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    const created = (await createRes.json()).area;
    createdIds.push(Number(created.id));
    await expect(form).toHaveCount(0);
    await expect(panel.locator('[data-testid="manage-area-row"]').filter({ hasText: newAreaName })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
    await expect(panel.locator('[data-testid="manage-area-row"]').filter({ hasText: newAreaName })).toBeVisible();
    await page.getByRole("button", { name: /^add shift$/i }).click();
    const addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    await expectDialogFits(addDialog, "mobile Add shift dialog", MOBILE.width);
    const mobileDialogAreaOptions = await addDialog.getByLabel(/^area$/i).locator("option").allInnerTexts();
    expect(mobileDialogAreaOptions).toContain(newAreaName);
    await addDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addDialog).toHaveCount(0);

    // Delete unused area via mobile dialog.
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
    const newRow = panel.locator('[data-testid="manage-area-row"]').filter({ hasText: newAreaName }).first();
    await expectTouchTarget(newRow.getByRole("button", { name: /^delete$/i }), "Delete area");
    await newRow.getByRole("button", { name: /^delete$/i }).click();
    let deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await expectDialogFits(deleteDialog, "mobile Delete area dialog", MOBILE.width);
    await expectTouchTarget(deleteDialog.getByRole("button", { name: /^cancel$/i }), "Cancel delete area");
    await expectTouchTarget(deleteDialog.getByRole("button", { name: /^confirm delete$/i }), "Confirm delete area");
    await deleteDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(deleteDialog).toHaveCount(0);
    await newRow.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    const [unusedRes] = await Promise.all([
      page.waitForResponse((res) => res.url().includes(`/api/areas/${created.id}`) && res.request().method() === "DELETE"),
      deleteDialog.getByRole("button", { name: /^confirm delete$/i }).click(),
    ]);
    expect(unusedRes.status()).toBe(200);
    await expect(deleteDialog).toHaveCount(0);
    createdIds.splice(createdIds.indexOf(Number(created.id)), 1);

    // In-use replacement on mobile.
    const createA = await manager.post("/api/areas", { data: { name: areaAName, colour: "#334455" } });
    const areaA = expectJsonContent(createA, 201).area;
    areaAId = Number(areaA.id);
    createdIds.push(areaAId);
    const createB = await manager.post("/api/areas", { data: { name: areaBName, colour: "#667788" } });
    const areaB = expectJsonContent(createB, 201).area;
    areaBId = Number(areaB.id);
    createdIds.push(areaBId);
    fixture = insertAreaFixture({
      areaId: areaAId,
      locationId: locationKp,
      shiftDate: weekStart,
    });
    await gotoSchedule(page, weekStart, locationKp);
    await expect(page.locator('[data-testid="mobile-schedule"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile schedule with in-use area");
    await page.getByRole("button", { name: /^manage shift areas$/i }).click();
    const rowA = panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaAId}"]`);
    await expect(rowA).toHaveAttribute("data-staff-count", "1");
    await expect(rowA).toHaveAttribute("data-shift-count", "1");
    await rowA.getByRole("button", { name: /^delete$/i }).click();
    deleteDialog = page.getByRole("dialog", { name: /^delete area$/i });
    await expectDialogFits(deleteDialog, "mobile Delete in-use area dialog", MOBILE.width);
    await expect(deleteDialog).toContainText(/Staff:\s*1/);
    const replacementSelect = deleteDialog.getByLabel(/^replacement area$/i);
    await expectTouchTarget(replacementSelect, "Replacement area select");
    const confirmDelete = deleteDialog.getByRole("button", { name: /^confirm delete$/i });
    await expect(confirmDelete).toBeDisabled();
    await replacementSelect.selectOption({ label: areaBName });
    await expect(confirmDelete).toBeEnabled();
    const [replaceRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/areas/${areaAId}`) &&
          res.url().includes(`replacementAreaId=${areaBId}`) &&
          res.request().method() === "DELETE",
      ),
      confirmDelete.click(),
    ]);
    expect(replaceRes.status()).toBe(200);
    await expect(deleteDialog).toHaveCount(0);
    await ensureManagePanel(page);
    await expect(panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaAId}"]`)).toHaveCount(0);
    await expect(
      panel.locator(`[data-testid="manage-area-row"][data-area-id="${areaBId}"]`),
    ).toHaveAttribute("data-staff-count", "1");
    expect(countAreaRefs(areaBId)).toEqual({
      employee_profiles: 1,
      shifts: 1,
      clock_sessions: 1,
      timesheet_entries: 1,
    });
    createdIds.splice(createdIds.indexOf(areaAId), 1);
    areaAId = null;
    await expectNoHorizontalOverflow(page, "mobile schedule after area move");

    removeAreaFixture(fixture);
    fixture = null;
    expectJsonContent(await manager.delete(`/api/areas/${areaBId}`), 200);
    createdIds.splice(createdIds.indexOf(areaBId), 1);
    areaBId = null;
  } finally {
    if (fixture) removeAreaFixture(fixture);
    for (const id of createdIds) await deleteAreaQuietly(manager, id);
  }
});

test("AC-53 API: manager GET /api/schedule costs exact seven dates/weekly, location scope, search ignored, updates on rate/reassign/delete/publish/week and employee privacy", async () => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const employee = await employeeClient("owen@kestrel.test");
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-02-06");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const locationKp = dir.locationId("Digipark Sydney");
  const owenId = dir.staffId("owen@kestrel.test");
  const createdIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "AC53 API Temp Location");
    tempLocationId = Number(tempLocation.id);
    const locationNq = tempLocationId;
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: dates[0],
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: areaId(dir, "Manager/Supervisor"),
      status: "draft",
      notes: "AC53 API owen draft",
    });
    createdIds.push(owenShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dates[0],
      startTime: "10:00",
      endTime: "16:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "Guest Experience"),
      status: "published",
      notes: "AC53 API tessa published",
    });
    createdIds.push(tessaShift.id);
    const openShift = await createShift(manager, dir, null, {
      date: dates[0],
      startTime: "09:00",
      endTime: "12:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 API open excluded",
    });
    createdIds.push(openShift.id);
    const nadiaShift = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dates[1],
      startTime: "22:00",
      endTime: "06:00",
      breakMinutes: 0,
      locationId: locationNq,
      areaId: areaId(dir, "Reception and 7D Cinema"),
      status: "published",
      notes: "AC53 API nadia overnight",
    });
    createdIds.push(nadiaShift.id);
    const soraShift = await createShift(manager, dir, "sora@kestrel.test", {
      date: dates[2],
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "Guest Experience"),
      status: "published",
      notes: "AC53 API sora published",
    });
    createdIds.push(soraShift.id);

    const getCosts = async (query: string): Promise<{ costs: any; body: any; text: string }> => {
      const res = await manager.get(`/api/schedule?${query}`);
      const body = expectJsonContent(res, 200);
      return { costs: body.costs, body, text: res.text };
    };
    const expectedZero = Object.fromEntries(dates.map((date) => [date, 0]));

    let current = await getCosts(`weekStart=${weekStart}`);
    expect(current.costs.currency).toBe("AUD");
    expect(Object.keys(current.costs.dailyCents).sort()).toEqual([...dates].sort());
    expect(current.costs.dailyCents).toEqual({
      ...expectedZero,
      [dates[0]]: 42375,
      [dates[1]]: 22800,
      [dates[2]]: 11600,
    });
    expect(current.costs.weeklyCents).toBe(42375 + 22800 + 11600);

    current = await getCosts(`weekStart=${weekStart}&locationId=${locationKp}`);
    expect(current.costs.dailyCents).toEqual({
      ...expectedZero,
      [dates[0]]: 42375,
      [dates[2]]: 11600,
    });
    expect(current.costs.weeklyCents).toBe(42375 + 11600);

    current = await getCosts(`weekStart=${weekStart}&q=Owen`);
    expect(current.costs.dailyCents).toEqual({
      ...expectedZero,
      [dates[0]]: 42375,
      [dates[1]]: 22800,
      [dates[2]]: 11600,
    });
    expect(current.costs.weeklyCents).toBe(42375 + 22800 + 11600);

    // Employee response omits costs and exposes no cost/rate fields anywhere.
    const empSchedule = await employee.get(`/api/schedule?weekStart=${weekStart}`);
    const empBody = expectJsonContent(empSchedule, 200);
    expect(Object.prototype.hasOwnProperty.call(empBody, "costs"), "employee schedule must omit costs").toBe(false);
    const empText = empSchedule.text;
    for (const forbidden of ["costs", "hourlyRateCents", "hourly_rate_cents", "costCents"]) {
      expect(empText, `employee schedule must not contain ${forbidden}`).not.toContain(forbidden);
    }
    for (const path of [
      `/api/shifts/${owenShift.id}`,
      `/api/open-shifts?weekStart=${weekStart}`,
      `/api/shift-offers`,
      `/api/shift-swaps`,
      `/api/calendar?weekStart=${weekStart}`,
      "/api/profile",
    ]) {
      const res = await employee.get(path);
      expect([200, 404], `GET ${path} status`).toContain(res.status);
      for (const forbidden of ["costCents", "hourlyRateCents", "hourly_rate_cents"]) {
        expect(res.text, `${path} must not leak ${forbidden}`).not.toContain(forbidden);
      }
      if (path !== `/api/shifts/${owenShift.id}`) {
        expect(res.text, `${path} must not leak costs`).not.toContain("costs");
      }
    }
    const managerShiftDetail = await manager.get(`/api/shifts/${owenShift.id}`);
    expect(managerShiftDetail.status).toBe(200);
    for (const forbidden of ["costCents", "hourlyRateCents", "hourly_rate_cents"]) {
      expect(managerShiftDetail.text, `shift detail must not leak ${forbidden}`).not.toContain(forbidden);
    }

    // Rate change updates cost at current employee rate.
    expect(
      (await manager.patch(`/api/staff/${owenId}`, { data: { hourlyRateCents: 4000 } })).status,
    ).toBe(200);
    current = await getCosts(`weekStart=${weekStart}`);
    expect(current.costs.dailyCents[dates[0]]).toBe(30000 + 18000);
    expect(current.costs.weeklyCents).toBe(30000 + 18000 + 22800 + 11600);

    // Reassignment uses incoming employee's rate.
    const soraId = dir.staffId("sora@kestrel.test");
    expect(
      (
        await manager.patch(`/api/shifts/${owenShift.id}`, {
          data: { employeeId: soraId },
        })
      ).status,
    ).toBe(200);
    current = await getCosts(`weekStart=${weekStart}`);
    expect(current.costs.dailyCents[dates[0]]).toBe(21750 + 18000);
    expect(current.costs.weeklyCents).toBe(21750 + 18000 + 22800 + 11600);

    // Delete updates total; publish/unpublish keeps draft+published inclusion; edit updates duration.
    expect((await manager.delete(`/api/shifts/${tessaShift.id}`)).status).toBe(200);
    current = await getCosts(`weekStart=${weekStart}`);
    expect(current.costs.dailyCents[dates[0]]).toBe(21750);
    expect((await manager.post(`/api/shifts/${owenShift.id}/publish`, { data: {} })).status).toBe(200);
    const published = await getCosts(`weekStart=${weekStart}`);
    expect(published.costs.weeklyCents).toBe(current.costs.weeklyCents);
    expect(
      (
        await manager.patch(`/api/shifts/${owenShift.id}`, {
          data: { breakMinutes: 0 },
        })
      ).status,
    ).toBe(200);
    current = await getCosts(`weekStart=${weekStart}`);
    expect(current.costs.dailyCents[dates[0]]).toBe(23200);
    expect(current.costs.weeklyCents).toBe(23200 + 22800 + 11600);

    // Next week starts at zero and reflects newly added shifts.
    const nextWeek = addDays(weekStart, 7);
    const nextDates = Array.from({ length: 7 }, (_, index) => addDays(nextWeek, index));
    const emptyWeek = await getCosts(`weekStart=${nextWeek}`);
    expect(emptyWeek.costs.dailyCents).toEqual(Object.fromEntries(nextDates.map((date) => [date, 0])));
    expect(emptyWeek.costs.weeklyCents).toBe(0);
    const nextShift = await createShift(manager, dir, "sora@kestrel.test", {
      date: nextWeek,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "Manager/Supervisor"),
      status: "draft",
      notes: "AC53 API next week",
    });
    createdIds.push(nextShift.id);
    const nextCosts = await getCosts(`weekStart=${nextWeek}`);
    expect(nextCosts.costs.dailyCents[nextWeek]).toBe(5800);
    expect(nextCosts.costs.weeklyCents).toBe(5800);

    const anon = newClient();
    expectJsonError(await anon.get(`/api/schedule?weekStart=${weekStart}`), 401);

    // Restore Owen's rate before cleanup.
    expect(
      (await manager.patch(`/api/staff/${owenId}`, { data: { hourlyRateCents: 3250 } })).status,
    ).toBe(200);
  } finally {
    await cleanupShifts(manager, createdIds);
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-53 UI desktop 1280: day-cost/weekly-cost values update on location/search/reassign/edit/delete/publish/week and employees see no cost UI", async ({
  page,
}) => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-03-06");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const locationKp = dir.locationId("Digipark Sydney");
  const liamId = dir.staffId("liam@kestrel.test");
  const createdIds: Array<number | string> = [];
  let tempLocationId: number | null = null;
  try {
    const tempLocation = await createTemporaryLocation(manager, "AC53 UI Temp Location");
    tempLocationId = Number(tempLocation.id);
    const locationNq = tempLocationId;
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: dates[0],
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: areaId(dir, "Manager/Supervisor"),
      status: "draft",
      notes: "AC53 UI owen draft",
    });
    createdIds.push(owenShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dates[0],
      startTime: "10:00",
      endTime: "16:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "Guest Experience"),
      status: "published",
      notes: "AC53 UI tessa published",
    });
    createdIds.push(tessaShift.id);
    const openShift = await createShift(manager, dir, null, {
      date: dates[0],
      startTime: "09:00",
      endTime: "12:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
    });
    createdIds.push(openShift.id);
    const nadiaShift = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dates[1],
      startTime: "22:00",
      endTime: "06:00",
      breakMinutes: 0,
      locationId: locationNq,
      areaId: areaId(dir, "Reception and 7D Cinema"),
      status: "published",
      notes: "AC53 UI nadia overnight",
    });
    createdIds.push(nadiaShift.id);
    const soraShift = await createShift(manager, dir, "sora@kestrel.test", {
      date: dates[2],
      startTime: "09:00",
      endTime: "13:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "Guest Experience"),
      status: "published",
      notes: "AC53 UI sora published",
    });
    createdIds.push(soraShift.id);

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);

    const expectDayCosts = async (expected: Record<string, number>) => {
      for (const date of dates) {
        const dayColumn = page.locator(`[data-testid="day-column"][data-date="${date}"]`);
        const cost = dayColumn.locator('[data-testid="day-cost"]');
        const cents = expected[date] ?? 0;
        await expect(cost, `day-cost for ${date}`).toBeVisible();
        await expect(cost).toHaveAttribute("data-date", date);
        await expect(cost).toHaveAttribute("data-cents", String(cents));
        await expect(cost).toContainText(formatAud(cents));
      }
    };
    const weekly = page.locator('[data-testid="weekly-cost"]').first();
    const expectWeekly = async (cents: number) => {
      await expect(weekly, "weekly-cost must be visible").toBeVisible();
      await expect(weekly).toHaveAttribute("data-cents", String(cents));
      await expect(weekly).toContainText(formatAud(cents));
    };

    // Digipark Sydney filter: Monday 42375, Wednesday 11600 => weekly 53975.
    await expectDayCosts({ [dates[0]]: 42375, [dates[2]]: 11600 });
    await expectWeekly(53975);

    // All locations adds Nadia's overnight temporary-location shift Tuesday 22800 => weekly 76775.
    await page.getByLabel(/^location$/i).selectOption({ label: "All locations" });
    await expectDayCosts({ [dates[0]]: 42375, [dates[1]]: 22800, [dates[2]]: 11600 });
    await expectWeekly(76775);

    // Search text must not change totals.
    const search = page.getByLabel(/^search employees$/i);
    await search.fill("Owen");
    await expectDayCosts({ [dates[0]]: 42375, [dates[1]]: 22800, [dates[2]]: 11600 });
    await expectWeekly(76775);
    await search.fill("");

    // Reassign Owen draft Monday to Liam (2950): 450m => 22125; Monday 40125; Digipark Sydney weekly 40125+11600=51725.
    expect(
      (await manager.patch(`/api/shifts/${owenShift.id}`, { data: { employeeId: liamId } })).status,
    ).toBe(200);
    await gotoSchedule(page, weekStart, locationKp);
    await expectDayCosts({ [dates[0]]: 40125, [dates[2]]: 11600 });
    await expectWeekly(51725);

    // Delete Tessa shift removes 18000 => Monday 22125; weekly 33725.
    expect((await manager.delete(`/api/shifts/${tessaShift.id}`)).status).toBe(200);
    await gotoSchedule(page, weekStart, locationKp);
    await expectDayCosts({ [dates[0]]: 22125, [dates[2]]: 11600 });
    await expectWeekly(33725);

    // Publish draft does not change totals (draft + published included).
    expect((await manager.post(`/api/shifts/${owenShift.id}/publish`, { data: {} })).status).toBe(200);
    await gotoSchedule(page, weekStart, locationKp);
    await expectDayCosts({ [dates[0]]: 22125, [dates[2]]: 11600 });
    await expectWeekly(33725);

    // Edit break to 0 => duration 480m at Liam 2950 = 23600; weekly 23600+11600=35200.
    expect(
      (await manager.patch(`/api/shifts/${owenShift.id}`, { data: { breakMinutes: 0 } })).status,
    ).toBe(200);
    await gotoSchedule(page, weekStart, locationKp);
    await expectDayCosts({ [dates[0]]: 23600, [dates[2]]: 11600 });
    await expectWeekly(35200);

    // Week navigation resets to next week's zero costs and returns.
    await page.getByRole("button", { name: /^next week$/i }).click();
    const nextDates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, 7 + index));
    for (const date of nextDates) {
      const cost = page.locator(`[data-testid="day-cost"][data-date="${date}"]`);
      await expect(cost).toHaveAttribute("data-cents", "0");
      await expect(cost).toContainText("$0.00");
    }
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "0");
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toContainText("$0.00");
    await page.getByRole("button", { name: /^previous week$/i }).click();
    await expectDayCosts({ [dates[0]]: 23600, [dates[2]]: 11600 });
    await expectWeekly(35200);

    // Employee sees no cost UI/testids/attributes/data-cents.
    await page.context().clearCookies();
    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);
    for (const selector of [
      '[data-testid="day-cost"]',
      '[data-testid="weekly-cost"]',
      '[data-testid="mobile-daily-cost"]',
      '[data-cents]',
    ]) {
      await expect(page.locator(selector), `employee must not render ${selector}`).toHaveCount(0);
    }
    const employeeScheduleText = await page.locator("main").innerText();
    expect(employeeScheduleText).not.toContain("$352.00");
    expect(employeeScheduleText).not.toContain("$236.00");
    await expectNoHorizontalOverflow(page, "desktop manager schedule cost UI");
  } finally {
    await cleanupShifts(manager, createdIds);
    await deleteLocationQuietly(manager, tempLocationId);
  }
});

test("AC-53/AC-54 UI mobile 390: weekly + selected-day cost in day/week views, Assign fallback chooser on every row with same semantics, touch targets, focus and no overflow", async ({
  page,
}) => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-04-03");
  const dateMon = weekStart;
  const dateTue = addDays(weekStart, 1);
  const dateWed = addDays(weekStart, 2);
  const dateThu = addDays(weekStart, 3);
  const locationKp = dir.locationId("Digipark Sydney");
  const createdIds: Array<number | string> = [];
  try {
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: dateMon,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile owen",
    });
    createdIds.push(owenShift.id);
    const openShift = await createShift(manager, dir, null, {
      date: dateMon,
      startTime: "12:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile open",
    });
    createdIds.push(openShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dateTue,
      startTime: "10:00",
      endTime: "12:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile tessa",
    });
    createdIds.push(tessaShift.id);
    const liamShift = await createShift(manager, dir, "liam@kestrel.test", {
      date: dateWed,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile liam conflict",
    });
    createdIds.push(liamShift.id);
    const conflictOpen = await createShift(manager, dir, null, {
      date: dateWed,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile open conflict",
    });
    createdIds.push(conflictOpen.id);
    const draftOpen = await createShift(manager, dir, null, {
      date: dateThu,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "draft",
      notes: "AC53 mobile draft open",
    });
    createdIds.push(draftOpen.id);

    await page.setViewportSize(MOBILE);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);
    const schedule = page.locator('[data-testid="mobile-schedule"]');
    await expect(schedule).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile schedule cost initial");

    const dailyCost = page.locator('[data-testid="mobile-daily-cost"]');
    const weeklyCost = page.locator('[data-testid="weekly-cost"]').first();
    // Initial Monday weekly = Owen 6500 + Tessa 6000 + Liam 5900 = 18400.
    await expect(dailyCost).toBeVisible();
    await expect(dailyCost).toHaveAttribute("data-date", dateMon);
    await expect(dailyCost).toHaveAttribute("data-cents", "6500");
    await expect(dailyCost).toContainText("$65.00");
    await expect(weeklyCost).toBeVisible();
    await expect(weeklyCost).toHaveAttribute("data-cents", "18400");
    await expect(weeklyCost).toContainText("$184.00");

    // Week view also shows selected-day and weekly cost; selecting Tuesday updates daily cost.
    await page.getByRole("button", { name: /^toggle schedule view$/i }).click();
    const weekGrid = page.locator('[data-testid="deputy-week-grid"]');
    await expect(weekGrid).toBeVisible();
    await expect(dailyCost).toBeVisible();
    await expect(dailyCost).toHaveAttribute("data-date", dateMon);
    await expect(weeklyCost).toHaveAttribute("data-cents", "18400");
    const weekBlock = weekGrid.locator(
      `[data-testid="deputy-week-block"][data-shift-id="${owenShift.id}"]`,
    );
    await expect(weekBlock).toBeVisible();
    const weekAssign = weekBlock.locator('[data-testid="assign-shift"]');
    await expectTouchTarget(weekAssign, "mobile week view Assign control");
    await expect(weekAssign).toHaveAccessibleName(/^assign$/i);
    await weekGrid.locator(`[data-testid="mobile-day-chip"][data-date="${dateTue}"]`).click();
    await expect(dailyCost).toHaveAttribute("data-date", dateTue);
    await expect(dailyCost).toHaveAttribute("data-cents", "6000");
    await expect(dailyCost).toContainText("$60.00");
    await expect(weeklyCost).toHaveAttribute("data-cents", "18400");
    await page.getByRole("button", { name: /^toggle schedule view$/i }).click();
    await expect(schedule).toBeVisible();
    await expect(dailyCost).toHaveAttribute("data-date", dateTue);
    await expect(dailyCost).toHaveAttribute("data-cents", "6000");
    await expectNoHorizontalOverflow(page, "mobile schedule week view costs");

    // Every mobile shift row exposes a ≥40px Assign button; select Monday first.
    await page.getByRole("button", { name: /^previous day$/i }).click();
    await expect(dailyCost).toHaveAttribute("data-date", dateMon);
    const monOwenRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${owenShift.id}"]`);
    const monOpenRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${openShift.id}"]`);
    await expect(monOwenRow).toBeVisible();
    await expect(monOpenRow).toBeVisible();
    for (const row of [monOwenRow, monOpenRow]) {
      const assign = row.locator('[data-testid="assign-shift"]');
      await expectTouchTarget(assign, "mobile Assign control");
      await expect(assign).toHaveAccessibleName(/^assign$/i);
    }

    // Open published shift via chooser: immediate assignment, no confirmation.
    const openAssign = monOpenRow.locator('[data-testid="assign-shift"]');
    await openAssign.click();
    let chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await expectDialogFits(chooser, "mobile Assign employee dialog", MOBILE.width);
    expect(
      await chooser.evaluate((dialog) => dialog.contains(document.activeElement)),
      "focus must move into Assign employee dialog",
    ).toBe(true);
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Sora Chen" });
    expect(
      page.getByRole("dialog", { name: /^reassign shift$/i }),
      "unassigned assign must not open overwrite confirmation",
    );
    const [openAssignRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/open-shifts/${openShift.id}/assign`) &&
          res.request().method() === "POST",
      ),
      chooser.getByRole("button", { name: /^assign shift$/i }).click(),
    ]);
    expect(openAssignRes.status()).toBe(200);
    await expect(chooser).toHaveCount(0);
    await expect(monOpenRow).toContainText(/Sora Chen/i);
    await expect(monOpenRow).toHaveAttribute("data-open", "false");
    await expect(dailyCost).toHaveAttribute("data-cents", "12300");
    await expect(dailyCost).toContainText("$123.00");
    await expect(weeklyCost).toHaveAttribute("data-cents", "24200");
    await expect(weeklyCost).toContainText("$242.00");
    await page.reload();
    await expect(
      page.locator(`[data-testid="mobile-shift"][data-shift-id="${openShift.id}"]`),
    ).toContainText(/Sora Chen/i);
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "24200");

    // Same-employee chooser is a no-op (no dialog/no request).
    const monOwenAgain = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${owenShift.id}"]`);
    let shiftRequests = 0;
    page.on("request", (request) => {
      if (
        ["PATCH", "POST"].includes(request.method()) &&
        (request.url().includes("/api/shifts/") || request.url().includes("/api/open-shifts/"))
      ) {
        shiftRequests += 1;
      }
    });
    const owenAssign = monOwenAgain.locator('[data-testid="assign-shift"]');
    await owenAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    await expect(chooser).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: /^reassign shift$/i })).toHaveCount(0);
    expect(shiftRequests, "same-employee Assign must send no request").toBe(0);
    await expect(monOwenAgain).toContainText(/Owen Patel/i);

    // Filled shift chooser -> overwrite confirmation; Cancel/Escape zero mutation; Confirm replaces + cost refresh.
    await page.getByRole("button", { name: /^next day$/i }).click();
    await expect(dailyCost).toHaveAttribute("data-date", dateTue);
    const tueRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${tessaShift.id}"]`);
    const tueAssign = tueRow.locator('[data-testid="assign-shift"]');
    const requestCountBefore = shiftRequests;
    await tueAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Nadia Reyes" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    let reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expectDialogFits(reassign, "mobile Reassign shift dialog", MOBILE.width);
    await expect(reassign).toContainText("Tessa Brooks");
    await expect(reassign).toContainText("Nadia Reyes");
    await expect(reassign).toContainText(formatShiftDate(dateTue));
    await expect(reassign).toContainText(/10:00 am/);
    await expect(reassign).toContainText(/12:00 pm/);
    await expect(reassign).toContainText("7D");
    expect(shiftRequests, "no API request before Confirm reassign").toBe(requestCountBefore);
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    expect(shiftRequests, "Cancel overwrite must send no request").toBe(requestCountBefore);
    await expect(tueRow).toContainText(/Tessa Brooks/i);
    expect(
      Number(expectJsonContent(await manager.get(`/api/shifts/${tessaShift.id}`), 200).shift.employeeId),
    ).toBe(dir.staffId("tessa@kestrel.test"));

    await tueAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Nadia Reyes" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(reassign).toHaveCount(0);
    expect(shiftRequests, "Escape overwrite must send no request").toBe(requestCountBefore);
    await expect(tueAssign).toBeFocused();

    await tueAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Nadia Reyes" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    const [reassignRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${tessaShift.id}`) &&
          res.request().method() === "PATCH",
      ),
      reassign.getByRole("button", { name: /^confirm reassign$/i }).click(),
    ]);
    expect(reassignRes.status()).toBe(200);
    await expect(reassign).toHaveCount(0);
    await expect(tueRow).toContainText(/Nadia Reyes/i);
    await expect(dailyCost).toHaveAttribute("data-cents", "5700");
    await expect(dailyCost).toContainText("$57.00");
    await expect(weeklyCost).toHaveAttribute("data-cents", "23900");

    // Filled confirm error: Nadia already works Thu; assigning Nadia onto Tessa's Thu shift conflicts.
    // Add an overlapping Nadia shift on Thursday via API, then try to replace Tessa's Thursday shift with Nadia.
    const nadiaThu = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dateThu,
      startTime: "13:00",
      endTime: "15:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile nadia thu",
    });
    createdIds.push(nadiaThu.id);
    const tessaThu = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dateThu,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile tessa thu",
    });
    createdIds.push(tessaThu.id);
    const nadiaConflict = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dateThu,
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: areaId(dir, "7D"),
      status: "published",
      notes: "AC53 mobile nadia conflict",
    });
    createdIds.push(nadiaConflict.id);
    await gotoSchedule(page, weekStart, locationKp);
    await page.getByRole("button", { name: /^next day$/i }).click(); // Tue
    await page.getByRole("button", { name: /^next day$/i }).click(); // Wed
    await page.getByRole("button", { name: /^next day$/i }).click(); // Thu
    await expect(dailyCost).toHaveAttribute("data-date", dateThu);
    const thuRow = schedule.locator(`[data-testid="mobile-shift"][data-shift-id="${tessaThu.id}"]`);
    const thuAssign = thuRow.locator('[data-testid="assign-shift"]');
    await thuAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Nadia Reyes" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    const [conflictPatch] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${tessaThu.id}`) &&
          res.request().method() === "PATCH",
      ),
      reassign.getByRole("button", { name: /^confirm reassign$/i }).click(),
    ]);
    expect(conflictPatch.status()).toBe(409);
    await expect(reassign.getByRole("alert")).toBeVisible();
    await expect(reassign.getByRole("alert")).toContainText(/overlap|conflict/i);
    await expect(reassign).toBeVisible();
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    await expect(thuRow).toContainText(/Tessa Brooks/i);
    expect(
      Number(expectJsonContent(await manager.get(`/api/shifts/${tessaThu.id}`), 200).shift.employeeId),
    ).toBe(dir.staffId("tessa@kestrel.test"));

    // Open shift assignment error (conflict) + draft open assignment via chooser.
    await page.getByRole("button", { name: /^previous day$/i }).click(); // Wed
    const wedOpenRow = schedule.locator(
      `[data-testid="mobile-shift"][data-shift-id="${conflictOpen.id}"]`,
    );
    await wedOpenRow.locator('[data-testid="assign-shift"]').click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Liam Novak" });
    const [conflictAssign] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/open-shifts/${conflictOpen.id}/assign`) &&
          res.request().method() === "POST",
      ),
      chooser.getByRole("button", { name: /^assign shift$/i }).click(),
    ]);
    expect(conflictAssign.status()).toBe(409);
    await expect(chooser.getByRole("alert")).toBeVisible();
    await expect(chooser.getByRole("alert")).toContainText(/overlap|conflict/i);
    await chooser.getByRole("button", { name: /^cancel$/i }).click();
    await expect(chooser).toHaveCount(0);
    await expect(wedOpenRow).toContainText(/Open/i);
    await expect(wedOpenRow).toHaveAttribute("data-open", "true");

    await page.getByRole("button", { name: /^next day$/i }).click(); // Thu
    const draftRow = schedule.locator(
      `[data-testid="mobile-shift"][data-shift-id="${draftOpen.id}"]`,
    );
    await expect(draftRow).toBeVisible();
    await draftRow.locator('[data-testid="assign-shift"]').click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Sora Chen" });
    const [draftAssign] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${draftOpen.id}`) &&
          res.request().method() === "PATCH",
      ),
      chooser.getByRole("button", { name: /^assign shift$/i }).click(),
    ]);
    expect(draftAssign.status()).toBe(200);
    await expect(chooser).toHaveCount(0);
    await expect(draftRow).toContainText(/Sora Chen/i);
    await expect(draftRow).toHaveAttribute("data-status", "draft");
    // Thursday: Nadia 13-15 (5700) + Tessa 09-11 (6000) + Nadia conflict (5700) + Sora draft (5800) = 23200.
    await expect(dailyCost).toHaveAttribute("data-cents", "23200");
    await expect(dailyCost).toContainText("$232.00");
    await expect(weeklyCost).toHaveAttribute("data-cents", "47100");
    await expectNoHorizontalOverflow(page, "mobile schedule after Assign fallback flows");
  } finally {
    await cleanupShifts(manager, createdIds);
  }
});

test("AC-54 UI desktop 1280: left active employee list, drag-and-drop assign open/filled/empty with confirm/cancel/Escape/same/error, drag-over and accessible Assign fallback", async ({
  page,
}) => {
  const manager = await managerClient();
  await assertSeededAreasApi(manager);
  const dir = await loadDirectory(manager);
  const weekStart = weekStartOf("2030-05-08");
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const locationKp = dir.locationId("Digipark Sydney");
  const area7d = areaId(dir, "7D");
  const owenId = dir.staffId("owen@kestrel.test");
  const tessaId = dir.staffId("tessa@kestrel.test");
  const nadiaId = dir.staffId("nadia@kestrel.test");
  const createdIds: Array<number | string> = [];
  let inactiveFixture: AreaFixture | null = null;
  try {
    const openPub = await createShift(manager, dir, null, {
      date: dates[0],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 open published",
    });
    createdIds.push(openPub.id);
    const openDraft = await createShift(manager, dir, null, {
      date: dates[0],
      startTime: "12:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "draft",
      notes: "AC54 open draft",
    });
    createdIds.push(openDraft.id);
    const conflictOpen = await createShift(manager, dir, null, {
      date: dates[0],
      startTime: "16:00",
      endTime: "18:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "draft",
      notes: "AC54 open draft conflict",
    });
    createdIds.push(conflictOpen.id);
    const conflictExisting = await createShift(manager, dir, "liam@kestrel.test", {
      date: dates[0],
      startTime: "16:00",
      endTime: "18:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 liam conflict",
    });
    createdIds.push(conflictExisting.id);
    const filledTessa = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dates[1],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 tessa filled",
    });
    createdIds.push(filledTessa.id);
    const filledSame = await createShift(manager, dir, "owen@kestrel.test", {
      date: dates[2],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 owen filled",
    });
    createdIds.push(filledSame.id);
    const filledError = await createShift(manager, dir, "tessa@kestrel.test", {
      date: dates[3],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 tessa filled error",
    });
    createdIds.push(filledError.id);
    const nadiaConflict = await createShift(manager, dir, "nadia@kestrel.test", {
      date: dates[3],
      startTime: "09:00",
      endTime: "11:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: area7d,
      status: "published",
      notes: "AC54 nadia conflict",
    });
    createdIds.push(nadiaConflict.id);
    inactiveFixture = insertAreaFixture({
      areaId: area7d,
      locationId: locationKp,
      shiftDate: dates[6],
      active: false,
      withUsage: false,
      firstName: "Inactive",
      lastName: "Staffer",
    });

    await page.setViewportSize(DESKTOP);
    await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
    await gotoSchedule(page, weekStart, locationKp);
    await expect(page.locator('[data-testid="week-grid"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop schedule with employee list");

    const employeeList = page.locator('[data-testid="employee-list"]');
    await expect(employeeList).toBeVisible();
    const items = employeeList.locator('[data-testid="employee-list-item"]');
    await expect(items).toHaveCount(9);
    const expectedActive = [
      { email: "maya@kestrel.test", name: "Maya Lin" },
      { email: "owen@kestrel.test", name: "Owen Patel" },
      { email: "tessa@kestrel.test", name: "Tessa Brooks" },
      { email: "liam@kestrel.test", name: "Liam Novak" },
      { email: "sora@kestrel.test", name: "Sora Chen" },
      { email: "nadia@kestrel.test", name: "Nadia Reyes" },
      { email: "rianna@kestrel.test", name: "Rianna Pereira" },
      { email: "vincent@kestrel.test", name: "Vincent Chen" },
      { email: "elizabeth@kestrel.test", name: "Elizabeth Petrova" },
    ];
    for (const person of expectedActive) {
      const item = employeeList.locator(
        `[data-testid="employee-list-item"][data-employee-id="${dir.staffId(person.email)}"]`,
      );
      await expect(item, `employee list item for ${person.name}`).toBeVisible();
      await expect(item).toHaveAttribute("draggable", "true");
      await expect(item).toContainText(person.name);
    }
    await expect(employeeList).not.toContainText("Inactive Staffer");
    await expect(employeeList).not.toContainText(inactiveFixture.email);
    const listBox = await employeeList.boundingBox();
    const gridBox = await page.locator('[data-testid="week-grid"]').boundingBox();
    expect(listBox && gridBox).toBeTruthy();
    expect(listBox!.x, "employee list must be left of week grid").toBeLessThan(gridBox!.x);
    expect(listBox!.x + listBox!.width, "employee list must sit adjacent to week grid").toBeLessThanOrEqual(
      gridBox!.x + 4,
    );

    const itemFor = (id: number) =>
      employeeList.locator(`[data-testid="employee-list-item"][data-employee-id="${id}"]`);
    const blockFor = (id: number | string) =>
      page.locator(`[data-testid="shift-block"][data-shift-id="${id}"]`);
    const weekly = page.locator('[data-testid="weekly-cost"]').first();
    const openPdialogCount = async () => page.getByRole("dialog").count();

    // Drag onto published open shift -> immediate open-shift assign, no dialog; cost refreshes.
    const [openPubRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/open-shifts/${openPub.id}/assign`) &&
          res.request().method() === "POST",
      ),
      itemFor(owenId).dragTo(blockFor(openPub.id)),
    ]);
    expect(openPubRes.status()).toBe(200);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(blockFor(openPub.id)).toContainText(/Owen Patel/i);
    await expect(blockFor(openPub.id)).toHaveAttribute("data-open", "false");
    await expect(
      page.locator(`[data-testid="open-shift"][data-shift-id="${openPub.id}"]`),
    ).toHaveCount(0);
    // Initial assigned cost: Tessa 6000 + Owen(Wed) 6500 + Tessa(Thu) 6000 + Liam 5900 + Nadia 5700 = 30100; + Owen Mon 6500 = 36600.
    await expect(weekly).toHaveAttribute("data-cents", "36600");
    await page.reload();
    await expect(blockFor(openPub.id)).toContainText(/Owen Patel/i);
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "36600");

    // Drag onto draft open shift -> PATCH assigning while staying draft, no dialog.
    const [openDraftRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${openDraft.id}`) &&
          res.request().method() === "PATCH",
      ),
      itemFor(tessaId).dragTo(blockFor(openDraft.id)),
    ]);
    expect(openDraftRes.status()).toBe(200);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(blockFor(openDraft.id)).toContainText(/Tessa Brooks/i);
    await expect(blockFor(openDraft.id)).toHaveAttribute("data-status", "draft");
    await expect(blockFor(openDraft.id)).toHaveAttribute("data-employee-id", String(tessaId));
    // + Tessa Mon 6000 => 42600.
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "42600");

    // Error drop: Liam conflicts with his existing Mon 16-18 shift -> role=alert, unchanged.
    const [conflictDropRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${conflictOpen.id}`) &&
          res.request().method() === "PATCH",
      ),
      itemFor(dir.staffId("liam@kestrel.test")).dragTo(blockFor(conflictOpen.id)),
    ]);
    expect(conflictDropRes.status()).toBe(409);
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByRole("alert").first()).toContainText(/overlap|conflict/i);
    await expect(blockFor(conflictOpen.id)).toContainText(/Open/i);
    await expect(blockFor(conflictOpen.id)).toHaveAttribute("data-open", "true");

    // Same-employee drop is a no-op: no dialog, no API request.
    let shiftWriteRequests = 0;
    page.on("request", (request) => {
      if (
        ["PATCH", "POST"].includes(request.method()) &&
        (request.url().includes("/api/shifts/") || request.url().includes("/api/open-shifts/"))
      ) {
        shiftWriteRequests += 1;
      }
    });
    const writesBeforeSame = shiftWriteRequests;
    await itemFor(owenId).dragTo(blockFor(filledSame.id));
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(shiftWriteRequests, "same-employee drop must send no write").toBe(writesBeforeSame);
    await expect(blockFor(filledSame.id)).toContainText(/Owen Patel/i);

    // Filled shift different employee: confirmation names both/date/time/area; cancel/Escape zero mutation; confirm PATCH + cost.
    const filledBlock = blockFor(filledTessa.id);
    await itemFor(nadiaId).dragTo(filledBlock);
    let reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await expect(reassign).toContainText("Tessa Brooks");
    await expect(reassign).toContainText("Nadia Reyes");
    await expect(reassign).toContainText(formatShiftDate(dates[1]));
    await expect(reassign).toContainText(/9:00 am/);
    await expect(reassign).toContainText(/11:00 am/);
    await expect(reassign).toContainText("7D");
    expect(shiftWriteRequests, "no API request before Confirm reassign (drag)").toBe(writesBeforeSame);
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    expect(shiftWriteRequests).toBe(writesBeforeSame);
    await expect(filledBlock).toContainText(/Tessa Brooks/i);
    await itemFor(nadiaId).dragTo(filledBlock);
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(reassign).toHaveCount(0);
    expect(shiftWriteRequests).toBe(writesBeforeSame);
    await itemFor(nadiaId).dragTo(filledBlock);
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    const [confirmRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${filledTessa.id}`) &&
          res.request().method() === "PATCH",
      ),
      reassign.getByRole("button", { name: /^confirm reassign$/i }).click(),
    ]);
    expect(confirmRes.status()).toBe(200);
    await expect(reassign).toHaveCount(0);
    await expect(filledBlock).toContainText(/Nadia Reyes/i);
    // Tessa 3000 -> Nadia 2850 for 120m: 6000 -> 5700 => weekly 42300.
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "42300");
    const confirmedShift = expectJsonContent(
      await manager.get(`/api/shifts/${filledTessa.id}`),
      200,
    ).shift;
    expect(Number(confirmedShift.employeeId)).toBe(nadiaId);
    expect(confirmedShift.status).toBe("published");
    expect(confirmedShift.startTime).toBe("09:00");
    expect(confirmedShift.endTime).toBe("11:00");
    expect(confirmedShift.locationId).toBe(locationKp);
    expect(confirmedShift.areaId).toBe(area7d);
    expect(confirmedShift.notes).toBe("AC54 tessa filled");

    // Filled confirm error: Nadia conflicts on Thu -> role=alert in dialog, original Tessa retained, cost unchanged.
    const weeklyBeforeError = await page.locator('[data-testid="weekly-cost"]').first().getAttribute("data-cents");
    await itemFor(nadiaId).dragTo(blockFor(filledError.id));
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    const [errorPatch] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${filledError.id}`) &&
          res.request().method() === "PATCH",
      ),
      reassign.getByRole("button", { name: /^confirm reassign$/i }).click(),
    ]);
    expect(errorPatch.status()).toBe(409);
    await expect(reassign.getByRole("alert")).toBeVisible();
    await expect(reassign.getByRole("alert")).toContainText(/overlap|conflict/i);
    await expect(reassign).toBeVisible();
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    await expect(blockFor(filledError.id)).toContainText(/Tessa Brooks/i);
    expect(
      Number(expectJsonContent(await manager.get(`/api/shifts/${filledError.id}`), 200).shift.employeeId),
    ).toBe(tessaId);
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute(
      "data-cents",
      String(weeklyBeforeError),
    );

    // Empty cell drop: prefilled Add shift dialog, no write until Save, Cancel no mutation; All locations uses first location.
    const fridayCell = page.locator(
      `[data-testid="area-cell"][data-area-id="${area7d}"][data-date="${dates[4]}"]`,
    );
    await expect(fridayCell).toBeVisible();
    await expect(fridayCell.locator('[data-testid="shift-block"]')).toHaveCount(0);
    const writesBeforeEmpty = shiftWriteRequests;
    await itemFor(owenId).dragTo(fridayCell);
    let addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByLabel(/^employee$/i)).toHaveValue(String(owenId));
    await expect(addDialog.getByLabel(/^date$/i)).toHaveValue(dates[4]);
    await expect(addDialog.getByLabel(/^area$/i)).toHaveValue(String(area7d));
    await expect(addDialog.getByLabel(/^location$/i)).toHaveValue(String(locationKp));
    await page.waitForTimeout(200);
    expect(shiftWriteRequests, "empty-cell drop must not write before Save shift").toBe(writesBeforeEmpty);
    await addDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addDialog).toHaveCount(0);
    expect(shiftWriteRequests).toBe(writesBeforeEmpty);
    await expect(fridayCell.locator('[data-testid="shift-block"]')).toHaveCount(0);

    await itemFor(owenId).dragTo(fridayCell);
    addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/shifts") && res.request().method() === "POST",
      ),
      addDialog.getByRole("button", { name: /^save shift$/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    const createdShift = (await createRes.json()).shift;
    createdIds.push(createdShift.id);
    await expect(addDialog).toHaveCount(0);
    const newBlock = fridayCell.locator('[data-testid="shift-block"]');
    await expect(newBlock).toBeVisible();
    await expect(newBlock).toContainText(/Owen Patel/i);
    await expect(newBlock).toHaveAttribute("data-status", "draft");
    expect(Number(createdShift.employeeId)).toBe(owenId);
    expect(createdShift.date).toBe(dates[4]);
    expect(Number(createdShift.areaId)).toBe(area7d);
    expect(Number(createdShift.locationId)).toBe(locationKp);
    // Default dialog 09:00-17:00 break 0 = 480m @ 3250 = 26000; weekly +26000 = 68300.
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "68300");

    await page.getByLabel(/^location$/i).selectOption({ label: "All locations" });
    const birthdayArea = areaId(dir, "Birthday Party");
    const satCell = page.locator(
      `[data-testid="area-cell"][data-area-id="${birthdayArea}"][data-date="${dates[5]}"]`,
    );
    await expect(satCell.locator('[data-testid="shift-block"]')).toHaveCount(0);
    await itemFor(tessaId).dragTo(satCell);
    addDialog = page.getByRole("dialog", { name: /^add shift$/i });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByLabel(/^location$/i)).toHaveValue(
      String(dir.locationId("Digipark Sydney")),
    );
    await addDialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(addDialog).toHaveCount(0);

    // Drop elsewhere (toolbar) does nothing.
    const beforeElsewhere = await openPdialogCount();
    await itemFor(nadiaId).dragTo(page.locator('[data-testid="schedule-toolbar"]'));
    await page.waitForTimeout(300);
    expect(await openPdialogCount()).toBe(beforeElsewhere);

    // Drag-over visual indication on a valid empty cell.
    const sundayCell = page.locator(
      `[data-testid="area-cell"][data-area-id="${area7d}"][data-date="${dates[6]}"]`,
    );
    await expect(sundayCell.locator('[data-testid="shift-block"]')).toHaveCount(0);
    await page.evaluate(
      ({ employeeId }) => {
        const source = document.querySelector(
          `[data-testid="employee-list-item"][data-employee-id="${employeeId}"]`,
        ) as HTMLElement | null;
        if (!source) throw new Error("employee source missing");
        const transfer = new DataTransfer();
        (window as any).__phase12Transfer = transfer;
        source.dispatchEvent(
          new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
      },
      { employeeId: owenId },
    );
    await page.evaluate(
      ({ areaIdValue, date }) => {
        const cell = document.querySelector(
          `[data-testid="area-cell"][data-area-id="${areaIdValue}"][data-date="${date}"]`,
        ) as HTMLElement | null;
        if (!cell) throw new Error("empty cell missing");
        const transfer = (window as any).__phase12Transfer as DataTransfer;
        cell.dispatchEvent(
          new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
        cell.dispatchEvent(
          new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
      },
      { areaIdValue: area7d, date: dates[6] },
    );
    await expect(sundayCell).toHaveAttribute("data-drag-over", "true");
    await page.evaluate(
      ({ areaIdValue, date, employeeId }) => {
        const cell = document.querySelector(
          `[data-testid="area-cell"][data-area-id="${areaIdValue}"][data-date="${date}"]`,
        ) as HTMLElement | null;
        const source = document.querySelector(
          `[data-testid="employee-list-item"][data-employee-id="${employeeId}"]`,
        ) as HTMLElement | null;
        const transfer = (window as any).__phase12Transfer as DataTransfer;
        cell?.dispatchEvent(
          new DragEvent("dragleave", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
        source?.dispatchEvent(
          new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
      },
      { areaIdValue: area7d, date: dates[6], employeeId: owenId },
    );
    await expect(sundayCell).not.toHaveAttribute("data-drag-over", "true");

    // Desktop accessible Assign fallback: keyboard focusable buttons on every shift block; chooser semantics.
    const assignButton = blockFor(conflictOpen.id).locator('[data-testid="assign-shift"]');
    await expect(assignButton).toBeVisible();
    await expect(assignButton).toHaveAccessibleName(/^assign$/i);
    await assignButton.focus();
    expect(await assignButton.evaluate((el) => document.activeElement === el)).toBe(true);
    await page.keyboard.press("Escape");
    // Escape with no dialog does nothing; open chooser via keyboard Enter.
    await assignButton.press("Enter");
    let chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await expect(chooser).toBeVisible();
    expect(await chooser.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(chooser).toHaveCount(0);
    await expect(assignButton).toBeFocused();

    // Unassigned draft via chooser -> immediate PATCH stays draft; cost refresh.
    await assignButton.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Sora Chen" });
    const [chooserDraftRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/shifts/${conflictOpen.id}`) &&
          res.request().method() === "PATCH",
      ),
      chooser.getByRole("button", { name: /^assign shift$/i }).click(),
    ]);
    expect(chooserDraftRes.status()).toBe(200);
    await expect(chooser).toHaveCount(0);
    await expect(blockFor(conflictOpen.id)).toContainText(/Sora Chen/i);
    await expect(blockFor(conflictOpen.id)).toHaveAttribute("data-status", "draft");
    // Sora 120m @ 2900 = 5800 => weekly 68300 + 5800 = 74100.
    await expect(page.locator('[data-testid="weekly-cost"]').first()).toHaveAttribute("data-cents", "74100");

    // Filled shift via chooser: different employee opens Reassign shift confirmation (Cancel no request); same employee no-op.
    const filledSameAssign = blockFor(filledSame.id).locator('[data-testid="assign-shift"]');
    await filledSameAssign.click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Owen Patel" });
    const writesBeforeChooserSame = shiftWriteRequests;
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    await expect(chooser).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: /^reassign shift$/i })).toHaveCount(0);
    expect(shiftWriteRequests).toBe(writesBeforeChooserSame);

    await blockFor(filledTessa.id).locator('[data-testid="assign-shift"]').click();
    chooser = page.getByRole("dialog", { name: /^assign employee$/i });
    await chooser.getByLabel(/^employee$/i).selectOption({ label: "Tessa Brooks" });
    await chooser.getByRole("button", { name: /^assign shift$/i }).click();
    reassign = page.getByRole("dialog", { name: /^reassign shift$/i });
    await expect(reassign).toBeVisible();
    await expect(reassign).toContainText("Nadia Reyes");
    await expect(reassign).toContainText("Tessa Brooks");
    await reassign.getByRole("button", { name: /^cancel$/i }).click();
    await expect(reassign).toHaveCount(0);
    expect(shiftWriteRequests).toBe(writesBeforeChooserSame);
    await expect(blockFor(filledTessa.id)).toContainText(/Nadia Reyes/i);
    await expectNoHorizontalOverflow(page, "desktop schedule after drag/drop and Assign fallback");
  } finally {
    if (inactiveFixture) removeAreaFixture(inactiveFixture);
    await cleanupShifts(manager, createdIds);
  }
});
