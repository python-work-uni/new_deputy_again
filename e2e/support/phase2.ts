/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, type Page } from "@playwright/test";
import { loginClient, type HttpClient } from "./http";
import { expectJsonContent } from "./assertions";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./env";
import { queryAll, queryOne, withDb } from "./db";

// Shared Phase 2 E2E helpers: Australia/Sydney date arithmetic, API-backed
// fixtures with cleanup, and reusable login/dialog utilities.

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export interface Directory {
  locations: Array<Record<string, any>>;
  areas: Array<Record<string, any>>;
  staff: Array<Record<string, any>>;
  locationId: (name: string) => number;
  areaId: (name: string) => number;
  staffByEmail: (email: string) => Record<string, any>;
  staffId: (email: string) => number;
}

export interface ShiftOverrides {
  employeeId?: number | null;
  locationId?: number;
  areaId?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
  breakMinutes?: number;
  notes?: string;
  status?: "draft" | "published";
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function weekdayIndexMondayFirst(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (dow + 6) % 7;
}

export function weekStartOf(date: string): string {
  return addDays(date, -weekdayIndexMondayFirst(date));
}

export function sydneyToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function managerClient(): Promise<HttpClient> {
  return loginClient(SEED_MANAGER_EMAIL, SEED_PASSWORD);
}

export async function employeeClient(email: string): Promise<HttpClient> {
  return loginClient(email, SEED_PASSWORD);
}

export async function loadDirectory(manager: HttpClient): Promise<Directory> {
  const locations = expectJsonContent(await manager.get("/api/locations"), 200).locations as Array<
    Record<string, any>
  >;
  const areas = expectJsonContent(await manager.get("/api/areas"), 200).areas as Array<Record<string, any>>;
  const staff = expectJsonContent(await manager.get("/api/staff"), 200).staff as Array<Record<string, any>>;
  const locationId = (name: string): number => {
    const found = locations.find((location) => location.name === name);
    if (!found) throw new Error(`Location not found: ${name}`);
    return Number(found.id);
  };
  const areaId = (name: string): number => {
    const found = areas.find((area) => area.name === name);
    if (!found) throw new Error(`Area not found: ${name}`);
    return Number(found.id);
  };
  const staffByEmail = (email: string): Record<string, any> => {
    const found = staff.find((person) => String(person.email).toLowerCase() === email.toLowerCase());
    if (!found) throw new Error(`Staff not found: ${email}`);
    return found;
  };
  const staffId = (email: string): number => Number(staffByEmail(email).id);
  return { locations, areas, staff, locationId, areaId, staffByEmail, staffId };
}

export function buildShiftPayload(
  directory: Directory,
  employeeEmail: string | null,
  overrides: ShiftOverrides = {},
): Record<string, unknown> {
  const employee = employeeEmail ? directory.staffByEmail(employeeEmail) : null;
  const payload: Record<string, unknown> = {
    employeeId: employee ? Number(employee.id) : null,
    locationId: employee ? Number(employee.primaryLocationId) : directory.locationId("Digipark Sydney"),
    areaId: employee ? Number(employee.areaId) : directory.areaId("Manager/Supervisor"),
    date: "2027-03-01",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    notes: "",
    status: "published",
    ...overrides,
  };
  return payload;
}

export async function createShiftRaw(
  manager: HttpClient,
  directory: Directory,
  employeeEmail: string | null,
  overrides: ShiftOverrides = {},
) {
  const payload = buildShiftPayload(directory, employeeEmail, overrides);
  const res = await manager.post("/api/shifts", { data: payload });
  return { res, payload };
}

export async function createShift(
  manager: HttpClient,
  directory: Directory,
  employeeEmail: string | null,
  overrides: ShiftOverrides = {},
): Promise<Record<string, any>> {
  const { res, payload } = await createShiftRaw(manager, directory, employeeEmail, overrides);
  expect(res.status, `POST /api/shifts failed for ${JSON.stringify(payload)}: ${res.status} ${res.text}`).toBe(
    201,
  );
  const body = expectJsonContent(res, 201);
  return body.shift as Record<string, any>;
}

export async function deleteShiftQuietly(manager: HttpClient, shiftId: number | string): Promise<void> {
  try {
    await manager.delete(`/api/shifts/${shiftId}`);
  } catch {
    // cleanup is best-effort
  }
}

export async function cleanupShifts(manager: HttpClient, shiftIds: Array<number | string | undefined | null>): Promise<void> {
  for (const id of shiftIds) {
    if (id !== undefined && id !== null) await deleteShiftQuietly(manager, id);
  }
}

export function weeklyAvailabilityPayload(
  overrides: Partial<
    Record<Weekday, { available: boolean; startTime?: string | null; endTime?: string | null }>
  > = {},
): Array<Record<string, unknown>> {
  return WEEKDAYS.map((weekday) => {
    const override = overrides[weekday];
    if (!override) {
      return { weekday, available: true, startTime: null, endTime: null };
    }
    return {
      weekday,
      available: override.available,
      startTime: override.startTime ?? null,
      endTime: override.endTime ?? null,
    };
  });
}

export async function putAvailability(
  client: HttpClient,
  overrides: Partial<
    Record<Weekday, { available: boolean; startTime?: string | null; endTime?: string | null }>
  > = {},
) {
  return client.put("/api/availability/weekly", { data: { weekly: weeklyAvailabilityPayload(overrides) } });
}

export async function resetAvailability(client: HttpClient): Promise<void> {
  const res = await putAvailability(client, {});
  expect(res.status, `reset availability failed: ${res.status} ${res.text}`).toBe(200);
  const body = expectJsonContent(await client.get("/api/availability"), 200);
  for (const block of body.dateBlocks ?? []) {
    try {
      await client.delete(`/api/availability/date-blocks/${block.id}`);
    } catch {
      // cleanup best-effort
    }
  }
}

export async function addDateBlock(client: HttpClient, date: string) {
  return client.post("/api/availability/date-blocks", { data: { date } });
}

export async function markAllNotificationsRead(client: HttpClient): Promise<void> {
  try {
    await client.post("/api/notifications/read-all", { data: {} });
  } catch {
    // endpoint may be missing in red phase; tests assert their own behaviour
  }
}

export async function getNotifications(client: HttpClient): Promise<{
  notifications: Array<Record<string, any>>;
  unreadCount: number;
}> {
  const body = expectJsonContent(await client.get("/api/notifications"), 200);
  return {
    notifications: (body.notifications ?? []) as Array<Record<string, any>>,
    unreadCount: Number(body.unreadCount ?? 0),
  };
}

export function timesheetRowsForShift(shiftId: number | string): Array<Record<string, any>> {
  return queryAll("SELECT * FROM timesheet_entries WHERE shift_id = ?", shiftId);
}

export function insertLinkedTimesheetEntry(employeeId: number | string, shiftId: number | string): number {
  return withDb((db) => {
    const result = db
      .prepare("INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (?, ?, ?)")
      .run(employeeId, shiftId, new Date().toISOString());
    return Number(result.lastInsertRowid);
  });
}

export function deleteTimesheetEntry(id: number | string): void {
  withDb((db) => {
    db.prepare("DELETE FROM timesheet_entries WHERE id = ?").run(id);
  });
}

// Inserts draft shifts out-of-band to exercise publish-all validation against
// legacy/pre-existing overlapping drafts that normal save validation rejects.
export function insertDraftShiftInDb(input: {
  employeeId: number;
  locationId: number;
  areaId: number;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes?: number;
  notes?: string;
}): number {
  return withDb((db) => {
    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
      )
      .run(
        input.employeeId,
        input.locationId,
        input.areaId,
        input.date,
        input.startTime,
        input.endTime,
        input.breakMinutes ?? 0,
        input.notes ?? "",
        now,
        now,
      );
    return Number(result.lastInsertRowid);
  });
}

export function findPendingLeaveRow(leaveId: number | string): Record<string, any> | undefined {
  return queryOne("SELECT * FROM leave_requests WHERE id = ?", leaveId);
}

export async function gotoWithQuery(page: Page, pathname: string, params: Record<string, string | number>): Promise<void> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  await page.goto(`${pathname}?${query.toString()}`);
  await expect(page.locator("main")).toBeVisible();
}

export async function openAndExpectDialog(page: Page, triggerName: string, dialogName: string) {
  await page.getByRole("button", { name: triggerName }).first().click();
  const dialog = page.getByRole("dialog", { name: dialogName });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function expectIdleApiReady(client: HttpClient): Promise<void> {
  const res = await client.get("/api/notifications");
  expect(res.status, `Phase 2 API not ready: GET /api/notifications returned ${res.status}: ${res.text.slice(0, 200)}`).toBe(200);
}

export async function createTemporaryLocation(
  manager: HttpClient,
  label: string,
): Promise<{ id: number; name: string; address: string; state: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const name = `${label} ${suffix}`;
  const res = await manager.post("/api/locations", {
    data: { name, address: "1 Temporary Way", state: "NSW" },
  });
  const body = expectJsonContent(res, 201);
  return body.location as { id: number; name: string; address: string; state: string };
}

export async function deleteLocationQuietly(
  manager: HttpClient,
  id: number | string | null | undefined,
): Promise<void> {
  if (id === undefined || id === null) return;
  try {
    await manager.delete(`/api/locations/${id}`);
  } catch {
    // cleanup is best-effort
  }
}
