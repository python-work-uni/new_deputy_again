/* eslint-disable @typescript-eslint/no-explicit-any */
import type { HttpClient } from "./http";
import { expectJsonContent } from "./assertions";
import { execSql, queryOne, queryAll } from "./db";
import {
  cleanupShifts,
  createShift,
  sydneyToday,
  type Directory,
  type ShiftOverrides,
} from "./phase2";

// Shared Phase 3 E2E helpers: Australia/Sydney UTC conversion, clock/timesheet
// API calls, deterministic DB fixture hooks (backdating clock timestamps and
// simulating finalised pay-run links) and best-effort cleanup.

export const SYDNEY_TZ = "Australia/Sydney";

function zoneOffsetMs(instantMs: number, timezone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(new Date(instantMs));
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  const asUtc = Date.UTC(
    values.year,
    (values.month ?? 1) - 1,
    values.day ?? 1,
    values.hour ?? 0,
    values.minute ?? 0,
    values.second ?? 0,
  );
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/** Convert a local business timezone date + HH:MM into a UTC ISO timestamp (DST-safe). */
export function localToUtcIso(
  date: string,
  time: string,
  timezone: string = SYDNEY_TZ,
): string {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, hours, minutes, 0, 0);
  let offset = zoneOffsetMs(wallAsUtc, timezone);
  let candidate = wallAsUtc - offset;
  for (let i = 0; i < 3; i += 1) {
    const nextOffset = zoneOffsetMs(candidate, timezone);
    if (nextOffset === offset) break;
    offset = nextOffset;
    candidate = wallAsUtc - offset;
  }
  return new Date(candidate).toISOString();
}

export function utcToLocalParts(
  iso: string,
  timezone: string = SYDNEY_TZ,
): { date: string; time: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = formatter.formatToParts(new Date(iso));
  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = part.value;
  }
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

export function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export function currentSydneyDate(): string {
  return sydneyToday();
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate(),
  ).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

export async function getClock(client: HttpClient): Promise<Record<string, any>> {
  return expectJsonContent(await client.get("/api/clock"), 200);
}

export function clockInRaw(client: HttpClient, data: Record<string, unknown>) {
  return client.post("/api/clock-in", { data });
}

export async function clockIn(
  client: HttpClient,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  const res = await clockInRaw(client, data);
  return expectJsonContent(res, 201).session as Record<string, any>;
}

export function clockOutRaw(client: HttpClient, data: Record<string, unknown> = {}) {
  return client.post("/api/clock-out", { data });
}

export async function clockOut(
  client: HttpClient,
  data: Record<string, unknown> = {},
): Promise<{ session: Record<string, any>; entry: Record<string, any> }> {
  return expectJsonContent(await clockOutRaw(client, data), 200);
}

export function startBreakRaw(client: HttpClient) {
  return client.post("/api/clock/breaks/start", { data: {} });
}

export async function startBreak(
  client: HttpClient,
): Promise<{ session: Record<string, any>; break: Record<string, any> }> {
  return expectJsonContent(await startBreakRaw(client), 201);
}

export function endBreakRaw(client: HttpClient) {
  return client.post("/api/clock/breaks/end", { data: {} });
}

export async function endBreak(
  client: HttpClient,
): Promise<{ session: Record<string, any>; break: Record<string, any> }> {
  return expectJsonContent(await endBreakRaw(client), 200);
}

export async function saveClockNotes(
  client: HttpClient,
  notes: string,
): Promise<Record<string, any>> {
  return expectJsonContent(await client.patch("/api/clock/notes", { data: { notes } }), 200)
    .session as Record<string, any>;
}

export async function listTimesheets(
  client: HttpClient,
  query: Record<string, string | number | undefined> = {},
): Promise<Record<string, any>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  const res = await client.get(qs ? `/api/timesheets?${qs}` : "/api/timesheets");
  return expectJsonContent(res, 200);
}

export async function getTimesheetEntry(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await client.get(`/api/timesheets/${id}`), 200).entry as Record<
    string,
    any
  >;
}

export function patchTimesheetRaw(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
) {
  return client.patch(`/api/timesheets/${id}`, { data });
}

export async function patchTimesheet(
  client: HttpClient,
  id: number | string,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await patchTimesheetRaw(client, id, data), 200).entry as Record<
    string,
    any
  >;
}

export function approveTimesheetRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/timesheets/${id}/approve`, { data: {} });
}

export async function approveTimesheet(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await approveTimesheetRaw(client, id), 200).entry as Record<
    string,
    any
  >;
}

export function rejectTimesheetRaw(
  client: HttpClient,
  id: number | string,
  reason: unknown,
) {
  return client.post(`/api/timesheets/${id}/reject`, { data: { reason } });
}

export async function rejectTimesheet(
  client: HttpClient,
  id: number | string,
  reason: string,
): Promise<Record<string, any>> {
  return expectJsonContent(await rejectTimesheetRaw(client, id, reason), 200).entry as Record<
    string,
    any
  >;
}

export function resubmitTimesheetRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/timesheets/${id}/resubmit`, { data: {} });
}

export async function resubmitTimesheet(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await resubmitTimesheetRaw(client, id), 200).entry as Record<
    string,
    any
  >;
}

export function reopenTimesheetRaw(client: HttpClient, id: number | string) {
  return client.post(`/api/timesheets/${id}/reopen`, { data: {} });
}

export async function reopenTimesheet(
  client: HttpClient,
  id: number | string,
): Promise<Record<string, any>> {
  return expectJsonContent(await reopenTimesheetRaw(client, id), 200).entry as Record<
    string,
    any
  >;
}

export function bulkApproveRaw(client: HttpClient, ids: unknown) {
  return client.post("/api/timesheets/bulk-approve", { data: { ids } });
}

export async function bulkApprove(
  client: HttpClient,
  ids: Array<number | string>,
): Promise<{ entries: Array<Record<string, any>>; approvedCount: number }> {
  return expectJsonContent(await bulkApproveRaw(client, ids), 200);
}

// ---------------------------------------------------------------------------
// Fixture/DB helpers
// ---------------------------------------------------------------------------

export function setClockSessionStartedAt(sessionId: number | string, iso: string): void {
  execSql("UPDATE clock_sessions SET started_at = ? WHERE id = ?", iso, sessionId);
}

export function setClockSessionStartedMinutesAgo(
  sessionId: number | string,
  minutes: number,
): void {
  setClockSessionStartedAt(sessionId, minutesAgoIso(minutes));
}

export function setBreakStartedAt(breakId: number | string, iso: string): void {
  execSql("UPDATE clock_breaks SET started_at = ? WHERE id = ?", iso, breakId);
}

export function setBreakTimes(
  breakId: number | string,
  startedAtIso: string,
  endedAtIso: string,
): void {
  execSql(
    "UPDATE clock_breaks SET started_at = ?, ended_at = ? WHERE id = ?",
    startedAtIso,
    endedAtIso,
    breakId,
  );
}

export function setEntryPayRunId(entryId: number | string, payRunId: number | string): void {
  execSql("UPDATE timesheet_entries SET pay_run_id = ? WHERE id = ?", payRunId, entryId);
}

export function getEntryRow(entryId: number | string): Record<string, any> | undefined {
  return queryOne("SELECT * FROM timesheet_entries WHERE id = ?", entryId);
}

export function getClockSessionRow(sessionId: number | string): Record<string, any> | undefined {
  return queryOne("SELECT * FROM clock_sessions WHERE id = ?", sessionId);
}

export function getBreakRows(sessionId: number | string): Array<Record<string, any>> {
  return queryAll("SELECT * FROM clock_breaks WHERE clock_session_id = ? ORDER BY id", sessionId);
}

export function countActiveClockSessions(employeeId: number | string): number {
  const row = queryOne(
    "SELECT COUNT(*) AS count FROM clock_sessions WHERE employee_id = ? AND ended_at IS NULL",
    employeeId,
  );
  return Number(row?.count ?? 0);
}

export interface Phase3Snapshot {
  entryId: number;
  sessionId: number;
  breakId: number;
}

function maxTableId(table: string): number {
  try {
    const row = queryOne(`SELECT COALESCE(MAX(id), 0) AS maxId FROM ${table}`);
    return Number(row?.maxId ?? 0);
  } catch {
    return 0;
  }
}

/** Capture the current maximum ids so a test can clean up exactly what it created. */
export function snapshotPhase3(): Phase3Snapshot {
  return {
    entryId: maxTableId("timesheet_entries"),
    sessionId: maxTableId("clock_sessions"),
    breakId: maxTableId("clock_breaks"),
  };
}

function safeExec(sql: string, ...params: any[]): void {
  try {
    execSql(sql, ...params);
  } catch {
    // Phase 3 tables may be missing during the red phase; cleanup stays best-effort.
  }
}

/** Best-effort cleanup of Phase 3 rows created after the snapshot, then owned shifts. */
export async function cleanupPhase3(
  snapshot: Phase3Snapshot,
  opts: { shiftIds?: Array<number | string | null | undefined>; manager?: HttpClient } = {},
): Promise<void> {
  safeExec("DELETE FROM clock_breaks WHERE id > ?", snapshot.breakId);
  safeExec("DELETE FROM clock_sessions WHERE id > ?", snapshot.sessionId);
  safeExec("DELETE FROM timesheet_entries WHERE id > ?", snapshot.entryId);
  const ids = (opts.shiftIds ?? []).filter(
    (id): id is number | string => id !== null && id !== undefined,
  );
  if (opts.manager && ids.length > 0) {
    await cleanupShifts(opts.manager, ids);
  }
}

export interface ManualEntryOptions {
  breakMinutes?: number;
  notes?: string;
  locationName?: string;
  areaName?: string;
}

export function manualEntryPayload(
  directory: Directory,
  employeeEmail: string,
  date: string,
  startTime: string,
  endTime: string,
  opts: ManualEntryOptions = {},
): Record<string, unknown> {
  const employee = directory.staffByEmail(employeeEmail);
  const defaultLocation =
    directory.locations.find((location) => Number(location.id) === Number(employee.primaryLocationId))
      ?.name ?? "Kestrel Pavilion";
  const defaultArea =
    directory.areas.find((area) => Number(area.id) === Number(employee.areaId))?.name ??
    "Manager/Supervisor";
  return {
    employeeId: Number(employee.id),
    locationId: directory.locationId(opts.locationName ?? defaultLocation),
    areaId: directory.areaId(opts.areaName ?? defaultArea),
    startedAt: localToUtcIso(date, startTime, SYDNEY_TZ),
    endedAt: localToUtcIso(date, endTime, SYDNEY_TZ),
    breakMinutes: opts.breakMinutes ?? 0,
    notes: opts.notes ?? "",
  };
}

export async function createManualEntryRaw(
  manager: HttpClient,
  data: Record<string, unknown>,
) {
  return manager.post("/api/timesheets", { data });
}

export async function createManualEntry(
  manager: HttpClient,
  data: Record<string, unknown>,
): Promise<Record<string, any>> {
  return expectJsonContent(await createManualEntryRaw(manager, data), 201).entry as Record<
    string,
    any
  >;
}

export async function createManualEntryFor(
  manager: HttpClient,
  directory: Directory,
  employeeEmail: string,
  date: string,
  startTime: string,
  endTime: string,
  opts: ManualEntryOptions = {},
): Promise<Record<string, any>> {
  return createManualEntry(
    manager,
    manualEntryPayload(directory, employeeEmail, date, startTime, endTime, opts),
  );
}

/** Create today's published shift for an employee using their primary location/area. */
export async function createTodayShift(
  manager: HttpClient,
  directory: Directory,
  employeeEmail: string,
  overrides: ShiftOverrides = {},
): Promise<Record<string, any>> {
  const employee = directory.staffByEmail(employeeEmail);
  return createShift(manager, directory, employeeEmail, {
    date: sydneyToday(),
    startTime: "00:00",
    endTime: "23:59",
    breakMinutes: 0,
    locationId: Number(employee.primaryLocationId),
    areaId: Number(employee.areaId),
    notes: `Phase 3 today shift ${employeeEmail}`,
    status: "published",
    ...overrides,
  });
}
