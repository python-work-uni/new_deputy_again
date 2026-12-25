import { getDb } from "./db";
import { ApiError } from "./errors";
import { notificationStatement } from "./notifications-store";
import { getBusinessSettings, getStaffById, listAreas, listLocations, locationExists, areaExists } from "./store";
import { addDays, DEFAULT_TIMEZONE, todayInTimezone, validateShiftTiming } from "./rostering";
import { listPublishedAssignedShiftsForEmployeeOnDate } from "./schedule-store";
import {
  canTransitionTimesheetStatus,
  computeClockMetrics,
  computeTimesheetMetrics,
  groupEntriesByWeek,
  minutesToHours,
  sumBreakMinutes,
  validateTimesheetInput,
  type TimesheetStatus,
} from "./timesheets";
import type {
  ClockBreakRecord,
  ClockSessionRecord,
  TimesheetEntryRecord,
  TimesheetWeekGroup,
} from "./timesheet-types";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

export async function timesheetTimezone(): Promise<string> {
  return (await getBusinessSettings()).timezone || DEFAULT_TIMEZONE;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function optionalNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function optionalText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return String(value);
}

function fullName(
  first: unknown,
  last: unknown,
  email: unknown,
  fallback: string | null = null,
): string | null {
  const hasName = first !== null && first !== undefined && last !== null && last !== undefined;
  if (hasName) {
    const name = `${String(first).trim()} ${String(last).trim()}`.trim();
    if (name.length > 0) return name;
  }
  if (email !== null && email !== undefined && String(email).trim().length > 0) {
    return String(email).trim();
  }
  return fallback;
}

function mapBreakRow(row: Row, asOf: string): ClockBreakRecord {
  const startedAt = String(row.started_at);
  const endedAt = row.ended_at === null || row.ended_at === undefined ? null : String(row.ended_at);
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt ?? asOf);
  const durationMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(0, Math.floor((endMs - startMs) / 60_000))
      : 0;
  return {
    id: Number(row.id),
    clockSessionId: Number(row.clock_session_id),
    startedAt,
    endedAt,
    durationMinutes,
    active: endedAt === null,
  };
}

function mapClockSessionRow(
  row: Row,
  breakRows: Row[],
  asOf: string,
  timezone: string,
): ClockSessionRecord {
  const startedAt = String(row.started_at);
  const endedAt = row.ended_at === null || row.ended_at === undefined ? null : String(row.ended_at);
  const breaks = breakRows.map((breakRow) => mapBreakRow(breakRow, asOf));
  const metricBreaks = breakRows.map((breakRow) => ({
    id: Number(breakRow.id),
    startedAt: String(breakRow.started_at),
    endedAt:
      breakRow.ended_at === null || breakRow.ended_at === undefined
        ? null
        : String(breakRow.ended_at),
  }));
  const metrics = computeClockMetrics({
    startedAt,
    endedAt,
    breaks: metricBreaks,
    asOf,
    timezone,
  });
  const activeBreak =
    metrics.activeBreakId === null
      ? null
      : breaks.find((item) => item.id === metrics.activeBreakId) ?? null;
  return {
    id: Number(row.id),
    employeeId: Number(row.employee_id),
    shiftId: optionalNumber(row.shift_id),
    locationId: Number(row.location_id),
    locationName: String(row.location_name ?? ""),
    areaId: Number(row.area_id),
    areaName: String(row.area_name ?? ""),
    startedAt,
    endedAt,
    notes: String(row.notes ?? ""),
    active: endedAt === null,
    elapsedMinutes: metrics.elapsedMinutes,
    breakMinutes: metrics.breakMinutes,
    payableMinutes: metrics.payableMinutes,
    isOnBreak: metrics.isOnBreak,
    activeBreak,
    breaks,
    createdAt: String(row.created_at),
    updatedAt: row.updated_at === null || row.updated_at === undefined ? String(row.created_at) : String(row.updated_at),
  };
}

const CLOCK_SESSION_SELECT = `
  SELECT cs.id, cs.employee_id, cs.shift_id, cs.location_id, cs.area_id,
         cs.started_at, cs.ended_at, cs.notes, cs.created_at, cs.updated_at,
         l.name AS location_name, a.name AS area_name
  FROM clock_sessions cs
  JOIN locations l ON l.id = cs.location_id
  JOIN areas a ON a.id = cs.area_id
`;

async function getClockSessionRowById(sessionId: number): Promise<Row | null> {
  const db = await getDb();
  return db
    .prepare(`${CLOCK_SESSION_SELECT} WHERE cs.id = ?`)
    .bind(sessionId)
    .first<Row>();
}

async function getActiveClockSessionRow(employeeId: number): Promise<Row | null> {
  const db = await getDb();
  return db
    .prepare(`${CLOCK_SESSION_SELECT} WHERE cs.employee_id = ? AND cs.ended_at IS NULL LIMIT 1`)
    .bind(employeeId)
    .first<Row>();
}

async function listBreakRows(sessionId: number): Promise<Row[]> {
  const db = await getDb();
  return db
    .prepare(
      `SELECT id, clock_session_id, started_at, ended_at, created_at
       FROM clock_breaks WHERE clock_session_id = ? ORDER BY id ASC`,
    )
    .bind(sessionId)
    .all<Row>();
}

async function mapSessionById(sessionId: number): Promise<ClockSessionRecord | null> {
  const row = await getClockSessionRowById(sessionId);
  if (!row) return null;
  const timezone = await timesheetTimezone();
  return mapClockSessionRow(row, await listBreakRows(sessionId), new Date().toISOString(), timezone);
}

export async function getActiveClockSessionForEmployee(
  employeeId: number,
): Promise<ClockSessionRecord | null> {
  const row = await getActiveClockSessionRow(employeeId);
  if (!row) return null;
  const timezone = await timesheetTimezone();
  return mapClockSessionRow(
    row,
    await listBreakRows(Number(row.id)),
    new Date().toISOString(),
    timezone,
  );
}

export async function getClockContextForUser(employeeId: number): Promise<{
  serverNow: string;
  activeSession: ClockSessionRecord | null;
  scheduledShifts: Awaited<ReturnType<typeof listPublishedAssignedShiftsForEmployeeOnDate>>;
  locations: Array<{ id: number; name: string }>;
  areas: Array<{ id: number; name: string }>;
}> {
  const timezone = await timesheetTimezone();
  const today = todayInTimezone(timezone);
  return {
    serverNow: new Date().toISOString(),
    activeSession: await getActiveClockSessionForEmployee(employeeId),
    scheduledShifts: await listPublishedAssignedShiftsForEmployeeOnDate(employeeId, today),
    locations: (await listLocations()).map((location) => ({ id: location.id, name: location.name })),
    areas: (await listAreas()).map((area) => ({ id: area.id, name: area.name })),
  };
}

async function requireActiveProfile(employeeId: number): Promise<void> {
  const staff = await getStaffById(employeeId);
  if (!staff) throw new ApiError(403, "Employee profile required");
  if (!staff.active) throw new ApiError(403, "Employee is inactive");
}

export async function clockInEmployee(
  employeeId: number,
  input: {
    shiftId?: number;
    locationId?: number;
    areaId?: number;
    notes: string;
  },
): Promise<ClockSessionRecord> {
  await requireActiveProfile(employeeId);
  const db = await getDb();
  if (await getActiveClockSessionRow(employeeId)) {
    throw new ApiError(409, "You already have an active clock session");
  }

  let shiftId: number | null = null;
  let locationId: number;
  let areaId: number;

  if (input.shiftId !== undefined) {
    const shift = await db
      .prepare(
        `SELECT id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, status
         FROM shifts WHERE id = ?`,
      )
      .bind(input.shiftId)
      .first<Row>();
    if (!shift || String(shift.status) !== "published") {
      throw new ApiError(404, "Shift not found");
    }
    if (
      shift.employee_id === null ||
      shift.employee_id === undefined ||
      Number(shift.employee_id) !== employeeId
    ) {
      throw new ApiError(403, "This shift is not assigned to you");
    }
    const today = todayInTimezone(await timesheetTimezone());
    if (String(shift.work_date) !== today) {
      throw new ApiError(400, "Only today's scheduled shifts can be clocked in");
    }
    shiftId = input.shiftId;
    locationId = Number(shift.location_id);
    areaId = Number(shift.area_id);
  } else {
    if (input.locationId === undefined || input.areaId === undefined) {
      throw new ApiError(400, "Location and area are required");
    }
    if (!(await locationExists(input.locationId))) throw new ApiError(400, "Location does not exist");
    if (!(await areaExists(input.areaId))) throw new ApiError(400, "Area does not exist");
    locationId = input.locationId;
    areaId = input.areaId;
  }

  const now = new Date().toISOString();
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO clock_sessions (
             employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
        )
        .bind(employeeId, shiftId, locationId, areaId, now, input.notes, now, now),
    ]);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (/unique|constraint/i.test(String((error as Error)?.message ?? ""))) {
      throw new ApiError(409, "You already have an active clock session");
    }
    throw error;
  }

  const session = await getActiveClockSessionForEmployee(employeeId);
  if (!session) throw new ApiError(500, "Could not start clock session");
  return session;
}

export async function startClockBreak(employeeId: number): Promise<{
  session: ClockSessionRecord;
  break: ClockBreakRecord;
}> {
  await requireActiveProfile(employeeId);
  const active = await getActiveClockSessionRow(employeeId);
  if (!active) throw new ApiError(409, "You are not clocked in");
  const sessionId = Number(active.id);
  const db = await getDb();
  const existingBreak = await db
    .prepare(
      "SELECT id FROM clock_breaks WHERE clock_session_id = ? AND ended_at IS NULL LIMIT 1",
    )
    .bind(sessionId)
    .first();
  if (existingBreak) throw new ApiError(409, "You already have an active break");

  const now = new Date().toISOString();
  let breakId: number;
  try {
    const results = await db.batch([
      db
        .prepare(
          "INSERT INTO clock_breaks (clock_session_id, started_at, ended_at, created_at) VALUES (?, ?, NULL, ?)",
        )
        .bind(sessionId, now, now),
      db.prepare("UPDATE clock_sessions SET updated_at = ? WHERE id = ?").bind(now, sessionId),
    ]);
    breakId = results[0].lastInsertRowid;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (/unique|constraint/i.test(String((error as Error)?.message ?? ""))) {
      throw new ApiError(409, "You already have an active break");
    }
    throw error;
  }

  const session = await mapSessionById(sessionId);
  if (!session) throw new ApiError(500, "Clock session not found");
  const clockBreak = session.breaks.find((item) => item.id === breakId) ?? null;
  if (!clockBreak) throw new ApiError(500, "Clock break not found");
  return { session, break: clockBreak };
}

export async function endClockBreak(employeeId: number): Promise<{
  session: ClockSessionRecord;
  break: ClockBreakRecord;
}> {
  await requireActiveProfile(employeeId);
  const active = await getActiveClockSessionRow(employeeId);
  if (!active) throw new ApiError(409, "You are not clocked in");
  const sessionId = Number(active.id);
  const db = await getDb();
  const activeBreak = await db
    .prepare(
      `SELECT id, clock_session_id, started_at, ended_at, created_at
       FROM clock_breaks WHERE clock_session_id = ? AND ended_at IS NULL LIMIT 1`,
    )
    .bind(sessionId)
    .first<Row>();
  if (!activeBreak) throw new ApiError(409, "No active break to end");
  const now = new Date().toISOString();
  if (Date.parse(now) < Date.parse(String(activeBreak.started_at))) {
    throw new ApiError(400, "Break end cannot be before break start");
  }
  const breakId = Number(activeBreak.id);
  await db.batch([
    db
      .prepare("UPDATE clock_breaks SET ended_at = ? WHERE id = ? AND ended_at IS NULL")
      .bind(now, breakId),
    db.prepare("UPDATE clock_sessions SET updated_at = ? WHERE id = ?").bind(now, sessionId),
  ]);
  const session = await mapSessionById(sessionId);
  if (!session) throw new ApiError(500, "Clock session not found");
  const clockBreak = session.breaks.find((item) => item.id === breakId) ?? null;
  if (!clockBreak) throw new ApiError(500, "Clock break not found");
  return { session, break: clockBreak };
}

export async function updateClockNotes(
  employeeId: number,
  notes: string,
): Promise<ClockSessionRecord> {
  await requireActiveProfile(employeeId);
  const active = await getActiveClockSessionRow(employeeId);
  if (!active) throw new ApiError(409, "You are not clocked in");
  const now = new Date().toISOString();
  const db = await getDb();
  await db
    .prepare("UPDATE clock_sessions SET notes = ?, updated_at = ? WHERE id = ? AND ended_at IS NULL")
    .bind(notes, now, Number(active.id))
    .run();
  const session = await mapSessionById(Number(active.id));
  if (!session) throw new ApiError(500, "Clock session not found");
  return session;
}

interface ShiftSnapshot {
  startAt: string;
  endAt: string;
  breakMinutes: number;
  payableMinutes: number;
}

async function getScheduledSnapshot(shiftId: number): Promise<ShiftSnapshot | null> {
  const db = await getDb();
  const shift = await db
    .prepare(
      `SELECT id, work_date, start_time, end_time, break_minutes FROM shifts WHERE id = ?`,
    )
    .bind(shiftId)
    .first<Row>();
  if (!shift) return null;
  const timing = validateShiftTiming({
    date: String(shift.work_date),
    startTime: String(shift.start_time),
    endTime: String(shift.end_time),
    breakMinutes: Number(shift.break_minutes),
    timezone: await timesheetTimezone(),
  });
  if (!timing.ok || !timing.startAt || !timing.endAt || timing.durationMinutes === undefined) {
    return null;
  }
  return {
    startAt: timing.startAt,
    endAt: timing.endAt,
    breakMinutes: Number(shift.break_minutes),
    payableMinutes: timing.durationMinutes,
  };
}

export async function clockOutEmployee(
  employeeId: number,
  notesOverride?: string,
): Promise<{ session: ClockSessionRecord; entry: TimesheetEntryRecord }> {
  await requireActiveProfile(employeeId);
  const active = await getActiveClockSessionRow(employeeId);
  if (!active) throw new ApiError(409, "You are not clocked in");
  const sessionId = Number(active.id);
  const startedAt = String(active.started_at);
  const now = new Date().toISOString();
  if (Date.parse(now) < Date.parse(startedAt)) {
    throw new ApiError(400, "Clock out time cannot be before clock in time");
  }
  const notes = notesOverride !== undefined ? notesOverride : String(active.notes ?? "");
  const shiftId = optionalNumber(active.shift_id);
  const snapshot = shiftId !== null ? await getScheduledSnapshot(shiftId) : null;
  const db = await getDb();
  const timezone = await timesheetTimezone();

  const breakRows = await db
    .prepare(
      "SELECT id, started_at, ended_at FROM clock_breaks WHERE clock_session_id = ? ORDER BY id ASC",
    )
    .bind(sessionId)
    .all<Row>();
  const breaks = breakRows.map((row) => ({
    id: Number(row.id),
    startedAt: String(row.started_at),
    endedAt:
      row.ended_at === null || row.ended_at === undefined ? now : String(row.ended_at),
  }));
  const breakMinutes = sumBreakMinutes(breaks);
  const validation = validateTimesheetInput({
    startedAt,
    endedAt: now,
    breakMinutes,
    notes,
    timezone,
  });
  if (!validation.ok) {
    throw new ApiError(400, validation.errors.join("; ") || "Invalid timesheet timing");
  }

  const statements: SqlStatement[] = [
    db
      .prepare(
        "UPDATE clock_breaks SET ended_at = ? WHERE clock_session_id = ? AND ended_at IS NULL",
      )
      .bind(now, sessionId),
    db
      .prepare(
        "UPDATE clock_sessions SET ended_at = ?, notes = ?, updated_at = ? WHERE id = ? AND ended_at IS NULL",
      )
      .bind(now, notes, now, sessionId),
    db
      .prepare(
        `INSERT INTO timesheet_entries (
           employee_id, shift_id, location_id, area_id, work_date,
           started_at, ended_at, break_minutes, payable_minutes,
           scheduled_start_at, scheduled_end_at, scheduled_break_minutes, scheduled_payable_minutes,
           notes, status, rejection_reason, approved_by, approved_at, rejected_by, rejected_at,
           edited_by, edited_at, resubmitted_at, pay_run_id, source, created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'clock', ?, ?, ?)`,
      )
      .bind(
        employeeId,
        shiftId,
        Number(active.location_id),
        Number(active.area_id),
        validation.workDate ?? "",
        startedAt,
        now,
        validation.breakMinutes ?? 0,
        validation.payableMinutes ?? 0,
        snapshot?.startAt ?? null,
        snapshot?.endAt ?? null,
        snapshot?.breakMinutes ?? null,
        snapshot?.payableMinutes ?? null,
        notes,
        employeeId,
        now,
        now,
      ),
  ];
  const results = await db.batch(statements);
  const entryId = results[2].lastInsertRowid;

  const session = await mapSessionById(sessionId);
  const entry = await getTimesheetEntryById(entryId);
  if (!session || !entry) throw new ApiError(500, "Could not complete clock out");
  return { session, entry };
}

// ---------------------------------------------------------------------------
// Timesheet entries
// ---------------------------------------------------------------------------

const ENTRY_SELECT = `
  SELECT te.id, te.employee_id, te.shift_id, te.location_id, te.area_id, te.work_date,
         te.started_at, te.ended_at, te.break_minutes, te.payable_minutes,
         te.scheduled_start_at, te.scheduled_end_at, te.scheduled_break_minutes,
         te.scheduled_payable_minutes, te.notes, te.status, te.rejection_reason,
         te.approved_by, te.approved_at, te.rejected_by, te.rejected_at,
         te.edited_by, te.edited_at, te.resubmitted_at, te.pay_run_id, te.source,
         te.created_by, te.created_at, te.updated_at,
         l.name AS location_name,
         a.name AS area_name,
         eu.email AS employee_email,
         ep.first_name AS employee_first, ep.last_name AS employee_last,
         cu.email AS created_email,
         cp.first_name AS created_first, cp.last_name AS created_last,
         au.email AS approved_email,
         ap.first_name AS approved_first, ap.last_name AS approved_last,
         ru.email AS rejected_email,
         rp.first_name AS rejected_first, rp.last_name AS rejected_last,
         edu.email AS edited_email,
         edp.first_name AS edited_first, edp.last_name AS edited_last
  FROM timesheet_entries te
  LEFT JOIN locations l ON l.id = te.location_id
  LEFT JOIN areas a ON a.id = te.area_id
  LEFT JOIN users eu ON eu.id = te.employee_id
  LEFT JOIN employee_profiles ep ON ep.user_id = te.employee_id
  LEFT JOIN users cu ON cu.id = te.created_by
  LEFT JOIN employee_profiles cp ON cp.user_id = te.created_by
  LEFT JOIN users au ON au.id = te.approved_by
  LEFT JOIN employee_profiles ap ON ap.user_id = te.approved_by
  LEFT JOIN users ru ON ru.id = te.rejected_by
  LEFT JOIN employee_profiles rp ON rp.user_id = te.rejected_by
  LEFT JOIN users edu ON edu.id = te.edited_by
  LEFT JOIN employee_profiles edp ON edp.user_id = te.edited_by
`;

function mapTimesheetEntryRow(row: Row, timezone: string): TimesheetEntryRecord {
  const shiftId = optionalNumber(row.shift_id);
  const startedAt = optionalText(row.started_at);
  const endedAt = optionalText(row.ended_at);
  const breakMinutes = Number(row.break_minutes ?? 0) || 0;
  const scheduledStartAt = optionalText(row.scheduled_start_at);
  const scheduledEndAt = optionalText(row.scheduled_end_at);
  const scheduledBreakMinutes = optionalNumber(row.scheduled_break_minutes);
  const scheduledPayableMinutes = optionalNumber(row.scheduled_payable_minutes);
  const linked = shiftId !== null && scheduledStartAt !== null && scheduledEndAt !== null;
  const status = String(row.status ?? "pending") as TimesheetStatus;

  let workDate = optionalText(row.work_date);
  let payableMinutes = Number(row.payable_minutes ?? 0) || 0;
  let varianceMinutes: number | null = null;
  let varianceHours: number | null = null;
  let lateMinutes = 0;
  let earlyMinutes = 0;
  let isLate = false;
  let isEarly = false;

  if (startedAt && endedAt && Number.isFinite(Date.parse(startedAt)) && Number.isFinite(Date.parse(endedAt))) {
    const metrics = computeTimesheetMetrics({
      startedAt,
      endedAt,
      breakMinutes,
      scheduledStartAt: linked ? scheduledStartAt : undefined,
      scheduledEndAt: linked ? scheduledEndAt : undefined,
      scheduledBreakMinutes: linked ? scheduledBreakMinutes ?? 0 : undefined,
      timezone,
    });
    workDate = metrics.workDate;
    payableMinutes = metrics.payableMinutes;
    varianceMinutes = metrics.varianceMinutes;
    varianceHours = metrics.varianceHours;
    lateMinutes = metrics.lateMinutes;
    earlyMinutes = metrics.earlyMinutes;
    isLate = metrics.isLate;
    isEarly = metrics.isEarly;
  } else if (!workDate) {
    const basis = optionalText(row.created_at);
    workDate =
      basis && Number.isFinite(Date.parse(basis))
        ? new Intl.DateTimeFormat("en-CA", {
            timeZone: timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(new Date(basis))
        : "1970-01-01";
  }

  const employeeName =
    fullName(row.employee_first, row.employee_last, row.employee_email, `Employee ${row.employee_id}`) ??
    `Employee ${row.employee_id}`;
  const createdAt = String(row.created_at);
  const updatedAt =
    row.updated_at === null || row.updated_at === undefined
      ? createdAt
      : String(row.updated_at);

  return {
    id: Number(row.id),
    employeeId: Number(row.employee_id),
    employeeName,
    shiftId,
    locationId: optionalNumber(row.location_id),
    locationName: optionalText(row.location_name),
    areaId: optionalNumber(row.area_id),
    areaName: optionalText(row.area_name),
    workDate,
    startedAt,
    endedAt,
    breakMinutes,
    payableMinutes,
    payableHours: round2(payableMinutes / 60),
    scheduledStartAt,
    scheduledEndAt,
    scheduledBreakMinutes,
    scheduledPayableMinutes,
    varianceMinutes,
    varianceHours,
    isLate,
    lateMinutes,
    isEarly,
    earlyMinutes,
    status,
    rejectionReason: optionalText(row.rejection_reason),
    notes: String(row.notes ?? ""),
    source: String(row.source ?? "clock"),
    createdBy: optionalNumber(row.created_by),
    createdByName: fullName(row.created_first, row.created_last, row.created_email),
    createdAt,
    updatedAt,
    approvedBy: optionalNumber(row.approved_by),
    approvedByName: fullName(row.approved_first, row.approved_last, row.approved_email),
    approvedAt: optionalText(row.approved_at),
    rejectedBy: optionalNumber(row.rejected_by),
    rejectedByName: fullName(row.rejected_first, row.rejected_last, row.rejected_email),
    rejectedAt: optionalText(row.rejected_at),
    editedBy: optionalNumber(row.edited_by),
    editedByName: fullName(row.edited_first, row.edited_last, row.edited_email),
    editedAt: optionalText(row.edited_at),
    resubmittedAt: optionalText(row.resubmitted_at),
    payRunId: optionalNumber(row.pay_run_id),
  };
}

export async function getTimesheetEntryById(
  entryId: number,
): Promise<TimesheetEntryRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${ENTRY_SELECT} WHERE te.id = ?`)
    .bind(entryId)
    .first<Row>();
  if (!row) return null;
  return mapTimesheetEntryRow(row, await timesheetTimezone());
}

export async function listTimesheetEntries(filters: {
  employeeId?: number;
  weekStart?: string;
  date?: string;
  locationId?: number;
  status?: TimesheetStatus;
  q?: string;
}): Promise<{
  entries: TimesheetEntryRecord[];
  weeks: TimesheetWeekGroup[];
  totalPayableMinutes: number;
  totalPayableHours: number;
}> {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  if (filters.employeeId !== undefined) {
    clauses.push("te.employee_id = ?");
    params.push(filters.employeeId);
  }
  if (filters.status !== undefined) {
    clauses.push("te.status = ?");
    params.push(filters.status);
  }
  if (filters.locationId !== undefined) {
    clauses.push("te.location_id = ?");
    params.push(filters.locationId);
  }
  if (filters.date !== undefined) {
    clauses.push("te.work_date = ?");
    params.push(filters.date);
  }
  if (filters.weekStart !== undefined) {
    clauses.push("te.work_date >= ? AND te.work_date <= ?");
    params.push(filters.weekStart, addDays(filters.weekStart, 6));
  }
  if (filters.q && filters.q.trim().length > 0) {
    const pattern = `%${filters.q.trim().toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    clauses.push(
      `(lower(coalesce(ep.first_name, '') || ' ' || coalesce(ep.last_name, '') || ' ' || coalesce(te.notes, '')) LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const db = await getDb();
  const rows = await db
    .prepare(
      `${ENTRY_SELECT} ${where}
       ORDER BY te.work_date DESC, te.started_at DESC, te.id DESC`,
    )
    .bind(...params)
    .all<Row>();
  const timezone = await timesheetTimezone();
  const entries = rows.map((row) => mapTimesheetEntryRow(row, timezone));
  const totalPayableMinutes = entries.reduce((sum, entry) => sum + entry.payableMinutes, 0);
  return {
    entries,
    weeks: groupEntriesByWeek(entries),
    totalPayableMinutes,
    totalPayableHours: round2(totalPayableMinutes / 60),
  };
}

export async function updateTimesheetEntryTiming(
  entryId: number,
  input: {
    startedAt: string;
    endedAt: string;
    breakMinutes: number;
    payableMinutes: number;
    workDate: string;
    notes: string;
    editorId: number;
  },
): Promise<TimesheetEntryRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `UPDATE timesheet_entries SET
         started_at = ?, ended_at = ?, break_minutes = ?, payable_minutes = ?, work_date = ?,
         notes = ?, edited_by = ?, edited_at = ?, updated_at = ?
       WHERE id = ? AND status IN ('pending', 'rejected') AND pay_run_id IS NULL`,
    )
    .bind(
      input.startedAt,
      input.endedAt,
      input.breakMinutes,
      input.payableMinutes,
      input.workDate,
      input.notes,
      input.editorId,
      now,
      now,
      entryId,
    )
    .run();
  if (Number(result.changes) !== 1) {
    throw new ApiError(409, "Approved timesheet entries cannot be edited");
  }
  const entry = await getTimesheetEntryById(entryId);
  if (!entry) throw new ApiError(404, "Timesheet entry not found");
  return entry;
}

export async function resubmitTimesheetEntry(
  entryId: number,
  actor: { id: number; role: string },
): Promise<TimesheetEntryRecord> {
  const existing = await getTimesheetEntryById(entryId);
  if (!existing) throw new ApiError(404, "Timesheet entry not found");
  if (actor.role !== "manager" && existing.employeeId !== actor.id) {
    throw new ApiError(403, "You can only resubmit your own timesheet entries");
  }
  const transition = canTransitionTimesheetStatus(existing.status, "resubmit");
  if (!transition.ok) throw new ApiError(409, transition.error ?? "Cannot resubmit entry");
  const now = new Date().toISOString();
  const db = await getDb();
  const result = await db
    .prepare(
      `UPDATE timesheet_entries SET
         status = 'pending', resubmitted_at = ?, rejection_reason = NULL, updated_at = ?
       WHERE id = ? AND status = 'rejected'`,
    )
    .bind(now, now, entryId)
    .run();
  if (Number(result.changes) !== 1) {
    throw new ApiError(409, transition.error ?? "Cannot resubmit entry");
  }
  return (await getTimesheetEntryById(entryId))!;
}

export async function approveTimesheetEntry(
  entryId: number,
  managerId: number,
): Promise<TimesheetEntryRecord> {
  const existing = await getTimesheetEntryById(entryId);
  if (!existing) throw new ApiError(404, "Timesheet entry not found");
  const transition = canTransitionTimesheetStatus(existing.status, "approve");
  if (!transition.ok) throw new ApiError(409, transition.error ?? "Cannot approve entry");
  const db = await getDb();
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE timesheet_entries SET
           status = 'approved', approved_by = ?, approved_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(managerId, now, now, entryId),
    notificationStatement(db, {
      userId: existing.employeeId,
      type: "timesheet_approved",
      title: "Timesheet approved",
      body: `Your timesheet entry for ${existing.workDate} (${existing.payableHours} h) was approved.`,
      entityType: "timesheet_entry",
      entityId: entryId,
    }),
  ]);
  return (await getTimesheetEntryById(entryId))!;
}

export async function rejectTimesheetEntry(
  entryId: number,
  managerId: number,
  reason: string,
): Promise<TimesheetEntryRecord> {
  const existing = await getTimesheetEntryById(entryId);
  if (!existing) throw new ApiError(404, "Timesheet entry not found");
  const transition = canTransitionTimesheetStatus(existing.status, "reject");
  if (!transition.ok) throw new ApiError(409, transition.error ?? "Cannot reject entry");
  const db = await getDb();
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE timesheet_entries SET
           status = 'rejected', rejection_reason = ?, rejected_by = ?, rejected_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(reason, managerId, now, now, entryId),
    notificationStatement(db, {
      userId: existing.employeeId,
      type: "timesheet_rejected",
      title: "Timesheet rejected",
      body: `Your timesheet entry for ${existing.workDate} was rejected: ${reason}`,
      entityType: "timesheet_entry",
      entityId: entryId,
    }),
  ]);
  return (await getTimesheetEntryById(entryId))!;
}

export async function reopenTimesheetEntry(
  entryId: number,
  managerId: number,
): Promise<TimesheetEntryRecord> {
  const existing = await getTimesheetEntryById(entryId);
  if (!existing) throw new ApiError(404, "Timesheet entry not found");
  const transition = canTransitionTimesheetStatus(existing.status, "reopen", {
    payRunId: existing.payRunId,
  });
  if (!transition.ok) throw new ApiError(409, transition.error ?? "Cannot reopen entry");
  const now = new Date().toISOString();
  const db = await getDb();
  const result = await db
    .prepare(
      `UPDATE timesheet_entries SET
         status = 'pending', approved_by = NULL, approved_at = NULL, rejection_reason = NULL,
         edited_by = ?, edited_at = ?, updated_at = ?
       WHERE id = ? AND status = 'approved' AND pay_run_id IS NULL`,
    )
    .bind(managerId, now, now, entryId)
    .run();
  if (Number(result.changes) !== 1) {
    throw new ApiError(409, transition.error ?? "Cannot reopen entry");
  }
  return (await getTimesheetEntryById(entryId))!;
}

export async function bulkApproveTimesheetEntries(
  entryIds: number[],
  managerId: number,
): Promise<{ entries: TimesheetEntryRecord[]; approvedCount: number }> {
  const loaded: Array<TimesheetEntryRecord | null> = [];
  for (const id of entryIds) {
    loaded.push(await getTimesheetEntryById(id));
  }
  if (loaded.some((entry) => entry === null)) {
    throw new ApiError(404, "Timesheet entry not found");
  }
  const existing = loaded as TimesheetEntryRecord[];
  if (existing.some((entry) => entry.status !== "pending")) {
    throw new ApiError(409, "Only pending timesheet entries can be approved");
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];
  for (const entry of existing) {
    statements.push(
      db
        .prepare(
          `UPDATE timesheet_entries SET
             status = 'approved', approved_by = ?, approved_at = ?, updated_at = ?
           WHERE id = ? AND status = 'pending'`,
        )
        .bind(managerId, now, now, entry.id),
      notificationStatement(db, {
        userId: entry.employeeId,
        type: "timesheet_approved",
        title: "Timesheet approved",
        body: `Your timesheet entry for ${entry.workDate} (${entry.payableHours} h) was approved.`,
        entityType: "timesheet_entry",
        entityId: entry.id,
      }),
    );
  }
  await db.batch(statements);
  const entries: TimesheetEntryRecord[] = [];
  for (const id of entryIds) {
    entries.push((await getTimesheetEntryById(id))!);
  }
  return {
    entries,
    approvedCount: entryIds.length,
  };
}

export async function createManualTimesheetEntry(input: {
  employeeId: number;
  locationId: number;
  areaId: number;
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
  payableMinutes: number;
  workDate: string;
  notes: string;
  createdBy: number;
}): Promise<TimesheetEntryRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO timesheet_entries (
         employee_id, shift_id, location_id, area_id, work_date,
         started_at, ended_at, break_minutes, payable_minutes,
         scheduled_start_at, scheduled_end_at, scheduled_break_minutes, scheduled_payable_minutes,
         notes, status, rejection_reason, approved_by, approved_at, rejected_by, rejected_at,
         edited_by, edited_at, resubmitted_at, pay_run_id, source, created_by, created_at, updated_at
       ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, 'pending', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'manual', ?, ?, ?)`,
    )
    .bind(
      input.employeeId,
      input.locationId,
      input.areaId,
      input.workDate,
      input.startedAt,
      input.endedAt,
      input.breakMinutes,
      input.payableMinutes,
      input.notes,
      input.createdBy,
      now,
      now,
    )
    .run();
  return (await getTimesheetEntryById(Number(result.lastInsertRowid)))!;
}

export async function validateEntryTiming(input: {
  startedAt: unknown;
  endedAt: unknown;
  breakMinutes: unknown;
  notes: unknown;
}): Promise<{
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
  payableMinutes: number;
  workDate: string;
  notes: string;
}> {
  const validation = validateTimesheetInput({
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    breakMinutes: input.breakMinutes,
    notes: input.notes,
    timezone: await timesheetTimezone(),
  });
  if (!validation.ok) {
    throw new ApiError(400, validation.errors.join("; ") || "Invalid timesheet entry");
  }
  return {
    startedAt: String(input.startedAt),
    endedAt: String(input.endedAt),
    breakMinutes: validation.breakMinutes ?? 0,
    payableMinutes: validation.payableMinutes ?? 0,
    workDate: validation.workDate ?? "",
    notes: typeof input.notes === "string" ? input.notes : "",
  };
}

export { minutesToHours };
