import type { SQLOutputValue } from "node:sqlite";
import { getDb, withTransaction } from "./db";
import { ApiError } from "./errors";
import { getBusinessSettings, getStaffById } from "./store";
import { createNotification } from "./notifications-store";
import {
  getOwnUnavailableForWeek,
  getUnavailableForEmployees,
  computeShiftWarnings,
} from "./availability-store";
import {
  addDays,
  intervalsOverlap,
  shiftDurationMinutes,
  validateShiftTiming,
} from "./rostering";
import type {
  OpenShiftRequestRecord,
  ScheduleLeaveEntry,
  ShiftRecord,
  ShiftStatus,
  ShiftWarning,
  UnavailableEntry,
  CoworkerOption,
} from "./rostering-types";

type Row = Record<string, SQLOutputValue>;

const SHIFT_SELECT = `
  SELECT s.id, s.employee_id, s.location_id, s.area_id, s.work_date, s.start_time, s.end_time,
         s.break_minutes, s.notes, s.status, s.created_at, s.updated_at,
         l.name AS location_name,
         a.name AS area_name, a.colour AS area_colour,
         u.email AS employee_email,
         p.first_name, p.last_name, p.preferred_name
  FROM shifts s
  JOIN locations l ON l.id = s.location_id
  JOIN areas a ON a.id = s.area_id
  LEFT JOIN users u ON u.id = s.employee_id
  LEFT JOIN employee_profiles p ON p.user_id = s.employee_id
`;

function timezone(): string {
  return getBusinessSettings().timezone || "Australia/Sydney";
}

function employeeFullName(row: Row): string | null {
  if (row.employee_id === null || row.employee_id === undefined) return null;
  const first = String(row.first_name ?? "").trim();
  const last = String(row.last_name ?? "").trim();
  const full = `${first} ${last}`.trim();
  return full || (row.employee_email ? String(row.employee_email) : `Employee ${row.employee_id}`);
}

export function mapShiftRow(
  row: Row,
  opts: { offerPending?: boolean; swapPending?: boolean } = {},
): ShiftRecord {
  const tz = timezone();
  const date = String(row.work_date);
  const startTime = String(row.start_time);
  const endTime = String(row.end_time);
  const breakMinutes = Number(row.break_minutes);
  const timing = validateShiftTiming({ date, startTime, endTime, breakMinutes, timezone: tz });
  const durationMinutes = timing.ok
    ? (timing.durationMinutes ?? shiftDurationMinutes(startTime, endTime, breakMinutes))
    : shiftDurationMinutes(startTime, endTime, breakMinutes);
  const employeeId =
    row.employee_id === null || row.employee_id === undefined ? null : Number(row.employee_id);
  const status = String(row.status) as ShiftStatus;
  const warnings =
    employeeId === null
      ? []
      : computeShiftWarnings({ employeeId, date, startTime, endTime });
  const shift: ShiftRecord = {
    id: Number(row.id),
    employeeId,
    employeeName: employeeFullName(row),
    locationId: Number(row.location_id),
    locationName: String(row.location_name),
    areaId: Number(row.area_id),
    areaName: String(row.area_name),
    areaColour: String(row.area_colour),
    date,
    startTime,
    endTime,
    breakMinutes,
    notes: String(row.notes ?? ""),
    status,
    isOpen: employeeId === null && status === "published",
    startAt: timing.ok && timing.startAt ? timing.startAt : "",
    endAt: timing.ok && timing.endAt ? timing.endAt : "",
    durationMinutes,
    warnings,
  };
  if (opts.offerPending !== undefined) shift.offerPending = opts.offerPending;
  if (opts.swapPending !== undefined) shift.swapPending = opts.swapPending;
  return shift;
}

export function getShiftRowById(shiftId: number): Row | undefined {
  return getDb().prepare(`${SHIFT_SELECT} WHERE s.id = ?`).get(shiftId) as Row | undefined;
}

export function getShiftById(shiftId: number): ShiftRecord | null {
  const row = getShiftRowById(shiftId);
  return row ? mapShiftRow(row) : null;
}

export function getShiftWithWarnings(shiftId: number): { shift: ShiftRecord; warnings: ShiftWarning[] } | null {
  const shift = getShiftById(shiftId);
  if (!shift) return null;
  return { shift, warnings: shift.warnings };
}

export function findOverlappingShift(
  employeeId: number,
  date: string,
  startTime: string,
  endTime: string,
  excludeIds: number[] = [],
): Row | null {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.id, s.work_date, s.start_time, s.end_time, s.break_minutes, s.employee_id, s.location_id, s.area_id, s.status
       FROM shifts s WHERE s.employee_id = ?`,
    )
    .all(employeeId) as Row[];
  const tz = timezone();
  const candidate = validateShiftTiming({ date, startTime, endTime, breakMinutes: 0, timezone: tz });
  if (!candidate.ok || !candidate.startAt || !candidate.endAt) return null;
  const excluded = new Set(excludeIds);
  for (const row of rows) {
    const id = Number(row.id);
    if (excluded.has(id)) continue;
    const other = validateShiftTiming({
      date: String(row.work_date),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      breakMinutes: 0,
      timezone: tz,
    });
    if (!other.ok || !other.startAt || !other.endAt) continue;
    if (intervalsOverlap(candidate.startAt, candidate.endAt, other.startAt, other.endAt)) {
      return row;
    }
  }
  return null;
}

export function findApprovedLeaveOnDate(employeeId: number, date: string): Row | null {
  const row = getDb()
    .prepare(
      `SELECT id, type, start_date, end_date, status FROM leave_requests
       WHERE employee_id = ? AND status = 'approved' AND start_date <= ? AND end_date >= ?
       LIMIT 1`,
    )
    .get(employeeId, date, date) as Row | undefined;
  return row ?? null;
}

export function assertNoHardConflicts(input: {
  employeeId: number | null;
  date: string;
  startTime: string;
  endTime: string;
  excludeShiftIds?: number[];
  label?: string;
}): void {
  if (input.employeeId === null) return;
  const prefix = input.label ? `${input.label}: ` : "";
  const overlap = findOverlappingShift(
    input.employeeId,
    input.date,
    input.startTime,
    input.endTime,
    input.excludeShiftIds ?? [],
  );
  if (overlap) {
    throw new ApiError(409, `${prefix}Shift overlaps another shift for this employee`);
  }
  const leave = findApprovedLeaveOnDate(input.employeeId, input.date);
  if (leave) {
    throw new ApiError(409, `${prefix}Employee has approved leave on this date`);
  }
}

export function countLinkedTimesheetEntries(shiftId: number): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM timesheet_entries WHERE shift_id = ?")
    .get(shiftId) as Row;
  return Number(row.count);
}

export interface ShiftWriteInput {
  employeeId: number | null;
  locationId: number;
  areaId: number;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  notes: string;
  status: ShiftStatus;
}

export function assertTiming(input: {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}): void {
  const result = validateShiftTiming({ ...input, timezone: timezone() });
  if (!result.ok) {
    throw new ApiError(400, result.errors.join("; ") || "Invalid shift timing");
  }
}

export function getActiveEmployeeOrNull(employeeId: number): {
  id: number;
  active: boolean;
  firstName: string;
  lastName: string;
  primaryLocationId: number;
} | null {
  const staff = getStaffById(employeeId);
  if (!staff) return null;
  return {
    id: staff.id,
    active: staff.active,
    firstName: staff.firstName,
    lastName: staff.lastName,
    primaryLocationId: staff.primaryLocationId,
  };
}

export function createShift(input: ShiftWriteInput): { shift: ShiftRecord; warnings: ShiftWarning[] } {
  assertTiming(input);
  if (input.employeeId !== null) {
    const employee = getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
    });
  }
  const db = getDb();
  const now = new Date().toISOString();
  const id = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.employeeId,
        input.locationId,
        input.areaId,
        input.date,
        input.startTime,
        input.endTime,
        input.breakMinutes,
        input.notes,
        input.status,
        now,
        now,
      );
    const shiftId = Number(result.lastInsertRowid);
    if (input.status === "published" && input.employeeId !== null) {
      createNotification({
        userId: input.employeeId,
        type: "shift_published",
        title: "New shift published",
        body: `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
        entityType: "shift",
        entityId: shiftId,
      });
    }
    return shiftId;
  });
  const shift = getShiftById(id)!;
  return { shift, warnings: shift.warnings };
}

export function updateShift(
  shiftId: number,
  input: ShiftWriteInput,
): { shift: ShiftRecord; warnings: ShiftWarning[] } {
  const existing = getShiftRowById(shiftId);
  if (!existing) throw new ApiError(404, "Shift not found");
  assertTiming(input);
  if (
    String(existing.status) === "published" &&
    input.status === "draft" &&
    countLinkedTimesheetEntries(shiftId) > 0
  ) {
    throw new ApiError(
      409,
      "Shift has linked timesheet entries and cannot be moved to draft",
    );
  }
  if (input.employeeId !== null) {
    const employee = getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      excludeShiftIds: [shiftId],
    });
  }
  const before = {
    employeeId: existing.employee_id === null ? null : Number(existing.employee_id),
    locationId: Number(existing.location_id),
    areaId: Number(existing.area_id),
    date: String(existing.work_date),
    startTime: String(existing.start_time),
    endTime: String(existing.end_time),
    breakMinutes: Number(existing.break_minutes),
    notes: String(existing.notes ?? ""),
    status: String(existing.status),
  };
  const changed =
    before.employeeId !== input.employeeId ||
    before.locationId !== input.locationId ||
    before.areaId !== input.areaId ||
    before.date !== input.date ||
    before.startTime !== input.startTime ||
    before.endTime !== input.endTime ||
    before.breakMinutes !== input.breakMinutes ||
    before.notes !== input.notes ||
    before.status !== input.status;
  const db = getDb();
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare(
      `UPDATE shifts SET employee_id = ?, location_id = ?, area_id = ?, work_date = ?,
         start_time = ?, end_time = ?, break_minutes = ?, notes = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.employeeId,
      input.locationId,
      input.areaId,
      input.date,
      input.startTime,
      input.endTime,
      input.breakMinutes,
      input.notes,
      input.status,
      now,
      shiftId,
    );
    if (changed && input.status === "published") {
      if (
        before.status === "published" &&
        before.employeeId !== null &&
        before.employeeId !== input.employeeId
      ) {
        createNotification({
          userId: before.employeeId,
          type: "shift_changed",
          title: "Shift updated",
          body: `Your shift on ${input.date} has been reassigned.`,
          entityType: "shift",
          entityId: shiftId,
        });
      }
      if (input.employeeId !== null) {
        createNotification({
          userId: input.employeeId,
          type: "shift_changed",
          title: "Shift updated",
          body: `Your shift on ${input.date} is now ${input.startTime}–${input.endTime}.`,
          entityType: "shift",
          entityId: shiftId,
        });
      }
    }
  });
  const shift = getShiftById(shiftId)!;
  return { shift, warnings: shift.warnings };
}

export function duplicateShift(
  sourceId: number,
  overrides: {
    date?: string;
    startTime?: string;
    endTime?: string;
    employeeId?: number | null;
    status?: ShiftStatus;
  },
): { shift: ShiftRecord; warnings: ShiftWarning[] } {
  const existing = getShiftRowById(sourceId);
  if (!existing) throw new ApiError(404, "Shift not found");
  const input: ShiftWriteInput = {
    employeeId:
      overrides.employeeId !== undefined
        ? overrides.employeeId
        : existing.employee_id === null
          ? null
          : Number(existing.employee_id),
    locationId: Number(existing.location_id),
    areaId: Number(existing.area_id),
    date: overrides.date ?? String(existing.work_date),
    startTime: overrides.startTime ?? String(existing.start_time),
    endTime: overrides.endTime ?? String(existing.end_time),
    breakMinutes: Number(existing.break_minutes),
    notes: String(existing.notes ?? ""),
    status: overrides.status ?? "draft",
  };
  assertTiming(input);
  if (input.employeeId !== null) {
    const employee = getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
    });
  }
  const db = getDb();
  const now = new Date().toISOString();
  const id = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.employeeId,
        input.locationId,
        input.areaId,
        input.date,
        input.startTime,
        input.endTime,
        input.breakMinutes,
        input.notes,
        input.status,
        now,
        now,
      );
    const shiftId = Number(result.lastInsertRowid);
    if (input.status === "published" && input.employeeId !== null) {
      createNotification({
        userId: input.employeeId,
        type: "shift_published",
        title: "New shift published",
        body: `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
        entityType: "shift",
        entityId: shiftId,
      });
    }
    return shiftId;
  });
  const shift = getShiftById(id)!;
  return { shift, warnings: shift.warnings };
}

export function deleteShift(shiftId: number): { ok: true } {
  const existing = getShiftRowById(shiftId);
  if (!existing) throw new ApiError(404, "Shift not found");
  const status = String(existing.status);
  const employeeId =
    existing.employee_id === null || existing.employee_id === undefined
      ? null
      : Number(existing.employee_id);
  if (countLinkedTimesheetEntries(shiftId) > 0) {
    throw new ApiError(409, "Shift has linked timesheet entries and cannot be deleted");
  }
  const db = getDb();
  withTransaction(db, () => {
    db.prepare("DELETE FROM shifts WHERE id = ?").run(shiftId);
    if (status === "published" && employeeId !== null) {
      createNotification({
        userId: employeeId,
        type: "shift_cancelled",
        title: "Shift cancelled",
        body: `Your shift on ${String(existing.work_date)} has been cancelled.`,
        entityType: "shift",
        entityId: shiftId,
      });
    }
  });
  return { ok: true };
}

export function publishShift(shiftId: number): { shift: ShiftRecord; warnings: ShiftWarning[] } {
  const row = getShiftRowById(shiftId);
  if (!row) throw new ApiError(404, "Shift not found");
  if (String(row.status) === "published") {
    const shift = getShiftById(shiftId)!;
    return { shift, warnings: shift.warnings };
  }
  const input = {
    employeeId:
      row.employee_id === null || row.employee_id === undefined ? null : Number(row.employee_id),
    date: String(row.work_date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    breakMinutes: Number(row.break_minutes),
  };
  assertTiming(input);
  if (input.employeeId !== null) {
    const employee = getActiveEmployeeOrNull(input.employeeId);
    if (!employee || !employee.active) {
      throw new ApiError(409, "Assigned employee is not active");
    }
    assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      excludeShiftIds: [shiftId],
    });
  }
  const db = getDb();
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare("UPDATE shifts SET status = 'published', updated_at = ? WHERE id = ?").run(now, shiftId);
    if (input.employeeId !== null) {
      createNotification({
        userId: input.employeeId,
        type: "shift_published",
        title: "New shift published",
        body: `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
        entityType: "shift",
        entityId: shiftId,
      });
    }
  });
  const shift = getShiftById(shiftId)!;
  return { shift, warnings: shift.warnings };
}

export function unpublishShift(shiftId: number): { shift: ShiftRecord; warnings: ShiftWarning[] } {
  const row = getShiftRowById(shiftId);
  if (!row) throw new ApiError(404, "Shift not found");
  if (String(row.status) !== "draft") {
    if (countLinkedTimesheetEntries(shiftId) > 0) {
      throw new ApiError(409, "Shift has linked timesheet entries and cannot be unpublished");
    }
    getDb()
      .prepare("UPDATE shifts SET status = 'draft', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), shiftId);
  }
  const shift = getShiftById(shiftId)!;
  return { shift, warnings: shift.warnings };
}

export function listDraftShiftsInWeek(weekStart: string, locationId?: number): Row[] {
  const weekEnd = addDays(weekStart, 6);
  const params: Array<string | number> = [weekStart, weekEnd];
  let where = "s.work_date >= ? AND s.work_date <= ? AND s.status = 'draft'";
  if (locationId !== undefined) {
    where += " AND s.location_id = ?";
    params.push(locationId);
  }
  return getDb()
    .prepare(`${SHIFT_SELECT} WHERE ${where} ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`)
    .all(...params) as Row[];
}

export function publishAllDrafts(input: {
  weekStart: string;
  locationId?: number;
}): { published: number; shifts: ShiftRecord[]; warnings: ShiftWarning[] } {
  const drafts = listDraftShiftsInWeek(input.weekStart, input.locationId);
  const draftIds = drafts.map((row) => Number(row.id));
  for (const row of drafts) {
    const draftId = Number(row.id);
    const employeeId =
      row.employee_id === null || row.employee_id === undefined ? null : Number(row.employee_id);
    const timing = {
      date: String(row.work_date),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      breakMinutes: Number(row.break_minutes),
    };
    assertTiming(timing);
    if (employeeId !== null) {
      const employee = getActiveEmployeeOrNull(employeeId);
      if (!employee || !employee.active) {
        throw new ApiError(409, "Assigned employee is not active");
      }
      assertNoHardConflicts({
        employeeId,
        date: timing.date,
        startTime: timing.startTime,
        endTime: timing.endTime,
        excludeShiftIds: [draftId],
      });
    }
  }
  if (drafts.length === 0) {
    return { published: 0, shifts: [], warnings: [] };
  }
  const db = getDb();
  const now = new Date().toISOString();
  withTransaction(db, () => {
    for (const row of drafts) {
      const id = Number(row.id);
      db.prepare("UPDATE shifts SET status = 'published', updated_at = ? WHERE id = ?").run(now, id);
      const employeeId =
        row.employee_id === null || row.employee_id === undefined ? null : Number(row.employee_id);
      if (employeeId !== null) {
        createNotification({
          userId: employeeId,
          type: "shift_published",
          title: "New shift published",
          body: `You have a published shift on ${String(row.work_date)} from ${String(row.start_time)} to ${String(row.end_time)}.`,
          entityType: "shift",
          entityId: id,
        });
      }
    }
  });
  const shifts = draftIds.map((id) => getShiftById(id)!).filter(Boolean);
  return { published: shifts.length, shifts, warnings: [] };
}

// ---------- Open shifts ----------

export function mapOpenShiftRequestRow(row: Row): OpenShiftRequestRecord {
  const result: OpenShiftRequestRecord = {
    id: Number(row.id),
    shiftId: Number(row.shift_id),
    employeeId: Number(row.employee_id),
    status: String(row.status) as OpenShiftRequestRecord["status"],
    createdAt: String(row.created_at),
  };
  if (row.first_name !== undefined || row.last_name !== undefined) {
    const full = `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim();
    if (full) result.employeeName = full;
  }
  return result;
}

export function listOpenShiftRequests(shiftId: number): OpenShiftRequestRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT r.*, p.first_name, p.last_name
       FROM open_shift_requests r
       LEFT JOIN employee_profiles p ON p.user_id = r.employee_id
       WHERE r.shift_id = ?
       ORDER BY r.created_at ASC, r.id ASC`,
    )
    .all(shiftId) as Row[];
  return rows.map(mapOpenShiftRequestRow);
}

export function createOpenShiftRequest(
  shiftId: number,
  user: { id: number; role: string },
): { request: OpenShiftRequestRecord } {
  if (user.role !== "employee") {
    throw new ApiError(403, "Only employees can request open shifts");
  }
  const db = getDb();
  const shift = db
    .prepare("SELECT id, employee_id, location_id, status FROM shifts WHERE id = ?")
    .get(shiftId) as Row | undefined;
  if (!shift) throw new ApiError(404, "Shift not found");
  const open = String(shift.status) === "published" && (shift.employee_id === null || shift.employee_id === undefined);
  if (!open) throw new ApiError(409, "Shift is not open for requests");
  const profile = db
    .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
    .get(user.id) as Row | undefined;
  if (!profile || Number(profile.primary_location_id) !== Number(shift.location_id)) {
    throw new ApiError(403, "This open shift is not at your primary location");
  }
  const duplicate = db
    .prepare(
      "SELECT id FROM open_shift_requests WHERE shift_id = ? AND employee_id = ? AND status = 'pending'",
    )
    .get(shiftId, user.id);
  if (duplicate) throw new ApiError(409, "You already have a pending request for this shift");
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO open_shift_requests (shift_id, employee_id, status, created_at, updated_at)
       VALUES (?, ?, 'pending', ?, ?)`,
    )
    .run(shiftId, user.id, now, now);
  const row = db
    .prepare(
      `SELECT r.*, p.first_name, p.last_name
       FROM open_shift_requests r
       LEFT JOIN employee_profiles p ON p.user_id = r.employee_id
       WHERE r.id = ?`,
    )
    .get(Number(result.lastInsertRowid)) as Row;
  return { request: mapOpenShiftRequestRow(row) };
}

export function withdrawOpenShiftRequest(
  shiftId: number,
  user: { id: number; role: string },
): { ok: true } {
  if (user.role !== "employee") {
    throw new ApiError(403, "Only employees can withdraw open shift requests");
  }
  const db = getDb();
  const shift = db.prepare("SELECT id FROM shifts WHERE id = ?").get(shiftId);
  if (!shift) throw new ApiError(404, "Shift not found");
  const pending = db
    .prepare(
      "SELECT id FROM open_shift_requests WHERE shift_id = ? AND employee_id = ? AND status = 'pending'",
    )
    .get(shiftId, user.id) as Row | undefined;
  if (!pending) throw new ApiError(404, "No pending request to withdraw for this shift");
  db.prepare(
    "UPDATE open_shift_requests SET status = 'withdrawn', updated_at = ? WHERE id = ?",
  ).run(new Date().toISOString(), Number(pending.id));
  return { ok: true };
}

export function listOpenShiftsForUser(
  user: { id: number; role: string },
  filters: { locationId?: number; weekStart?: string },
): { openShifts: ShiftRecord[]; myRequests: Array<{ id: number; shiftId: number; status: string }> } {
  const db = getDb();
  const clauses = ["s.status = 'published'", "s.employee_id IS NULL"];
  const params: Array<string | number> = [];
  let effectiveLocationId = filters.locationId;
  if (user.role !== "manager") {
    const profile = db
      .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
      .get(user.id) as Row | undefined;
    const primaryLocationId = profile ? Number(profile.primary_location_id) : -1;
    if (effectiveLocationId !== undefined && effectiveLocationId !== primaryLocationId) {
      return { openShifts: [], myRequests: [] };
    }
    effectiveLocationId = primaryLocationId;
  }
  if (effectiveLocationId !== undefined) {
    clauses.push("s.location_id = ?");
    params.push(effectiveLocationId);
  }
  if (filters.weekStart) {
    clauses.push("s.work_date >= ? AND s.work_date <= ?");
    params.push(filters.weekStart, addDays(filters.weekStart, 6));
  }
  const rows = db
    .prepare(
      `${SHIFT_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .all(...params) as Row[];
  const requestRows = db
    .prepare(
      "SELECT id, shift_id, status FROM open_shift_requests WHERE employee_id = ? ORDER BY created_at ASC, id ASC",
    )
    .all(user.id) as Row[];
  return {
    openShifts: rows.map((row) => mapShiftRow(row)),
    myRequests: requestRows.map((row) => ({
      id: Number(row.id),
      shiftId: Number(row.shift_id),
      status: String(row.status),
    })),
  };
}

export function assignOpenShift(
  shiftId: number,
  input: { employeeId?: number; requestId?: number },
): { shift: ShiftRecord; warnings: ShiftWarning[]; requests: OpenShiftRequestRecord[] } {
  const db = getDb();
  const shiftRow = getShiftRowById(shiftId);
  if (!shiftRow) throw new ApiError(404, "Shift not found");
  const open = String(shiftRow.status) === "published" && (shiftRow.employee_id === null || shiftRow.employee_id === undefined);
  if (!open) throw new ApiError(409, "Shift is not open");

  let targetEmployeeId: number;
  let approvedRequestId: number | null = null;
  if (input.requestId !== undefined) {
    const request = db
      .prepare("SELECT id, shift_id, employee_id, status FROM open_shift_requests WHERE id = ?")
      .get(input.requestId) as Row | undefined;
    if (!request) throw new ApiError(404, "Request not found");
    if (Number(request.shift_id) !== shiftId) {
      throw new ApiError(409, "Request does not belong to this shift");
    }
    if (String(request.status) !== "pending") {
      throw new ApiError(409, "Request is not pending");
    }
    targetEmployeeId = Number(request.employee_id);
    approvedRequestId = Number(request.id);
  } else if (input.employeeId !== undefined) {
    const employee = getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(409, "Employee is inactive");
    targetEmployeeId = input.employeeId;
  } else {
    throw new ApiError(400, "employeeId or requestId is required");
  }

  const employee = getActiveEmployeeOrNull(targetEmployeeId);
  if (!employee) throw new ApiError(400, "Employee does not exist");
  if (!employee.active) throw new ApiError(409, "Employee is inactive");

  const date = String(shiftRow.work_date);
  const startTime = String(shiftRow.start_time);
  const endTime = String(shiftRow.end_time);
  assertTiming({ date, startTime, endTime, breakMinutes: Number(shiftRow.break_minutes) });
  assertNoHardConflicts({
    employeeId: targetEmployeeId,
    date,
    startTime,
    endTime,
    excludeShiftIds: [shiftId],
  });
  const warnings = computeShiftWarnings({ employeeId: targetEmployeeId, date, startTime, endTime });

  const pendingBefore = db
    .prepare(
      `SELECT id, employee_id FROM open_shift_requests WHERE shift_id = ? AND status = 'pending'`,
    )
    .all(shiftId) as Row[];

  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare("UPDATE shifts SET employee_id = ?, status = 'published', updated_at = ? WHERE id = ?").run(
      targetEmployeeId,
      now,
      shiftId,
    );
    const updateRequest = db.prepare(
      "UPDATE open_shift_requests SET status = ?, updated_at = ? WHERE id = ?",
    );
    const toNotifyNotSelected: number[] = [];
    for (const request of pendingBefore) {
      const requestId = Number(request.id);
      const requestEmployee = Number(request.employee_id);
      if (requestEmployee === targetEmployeeId) {
        updateRequest.run("approved", now, requestId);
        if (approvedRequestId === null) approvedRequestId = requestId;
      } else {
        updateRequest.run("not_selected", now, requestId);
        toNotifyNotSelected.push(requestEmployee);
      }
    }
    if (approvedRequestId !== null) {
      const row = db
        .prepare("SELECT employee_id FROM open_shift_requests WHERE id = ?")
        .get(approvedRequestId) as Row | undefined;
      if (row) {
        updateRequest.run("approved", now, approvedRequestId);
      }
    }
    createNotification({
      userId: targetEmployeeId,
      type: "shift_assigned",
      title: "Shift assigned",
      body: `You have been assigned the shift on ${date} from ${startTime} to ${endTime}.`,
      entityType: "shift",
      entityId: shiftId,
    });
    for (const requesterId of toNotifyNotSelected) {
      createNotification({
        userId: requesterId,
        type: "open_shift_not_selected",
        title: "Open shift filled",
        body: `The open shift on ${date} from ${startTime} to ${endTime} has been filled by another employee.`,
        entityType: "shift",
        entityId: shiftId,
      });
    }
  });

  const shift = getShiftById(shiftId)!;
  return { shift, warnings, requests: listOpenShiftRequests(shiftId) };
}

// ---------- Schedule / calendar queries ----------

export function listSchedule(input: {
  role: string;
  weekStart: string;
  locationId?: number;
  employeeId?: number;
  areaId?: number;
  q?: string;
}): {
  weekStart: string;
  weekEnd: string;
  locationId: number | null;
  shifts: ShiftRecord[];
  openShifts: ShiftRecord[];
  leave: ScheduleLeaveEntry[];
  unavailable: UnavailableEntry[];
} {
  const db = getDb();
  const weekEnd = addDays(input.weekStart, 6);
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  if (input.role !== "manager") {
    clauses.push("s.work_date >= ? AND s.work_date <= ?");
    params.push(input.weekStart, weekEnd);
    clauses.push("s.status = 'published'");
  }
  if (input.locationId !== undefined) {
    clauses.push("s.location_id = ?");
    params.push(input.locationId);
  }
  if (input.employeeId !== undefined) {
    clauses.push("s.employee_id = ?");
    params.push(input.employeeId);
  }
  if (input.areaId !== undefined) {
    clauses.push("s.area_id = ?");
    params.push(input.areaId);
  }
  if (input.q && input.q.trim().length > 0) {
    const pattern = `%${input.q.trim().toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    clauses.push(
      `(lower(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '') || ' ' || coalesce(p.preferred_name, '')) LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern);
  }
  const rows = db
    .prepare(
      `${SHIFT_SELECT}${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""}
       ORDER BY s.work_date ASC, s.start_time ASC, s.area_id ASC, s.id ASC`,
    )
    .all(...params) as Row[];
  const shifts = rows.map((row) => mapShiftRow(row));
  const openShifts = shifts.filter((shift) => shift.isOpen);

  const employeeClauses = ["u.active = 1"];
  const employeeParams: Array<string | number> = [];
  if (input.locationId !== undefined) {
    employeeClauses.push("p.primary_location_id = ?");
    employeeParams.push(input.locationId);
  }
  if (input.employeeId !== undefined) {
    employeeClauses.push("u.id = ?");
    employeeParams.push(input.employeeId);
  }
  const employeeRows = db
    .prepare(
      `SELECT u.id, p.first_name, p.last_name
       FROM users u JOIN employee_profiles p ON p.user_id = u.id
       WHERE ${employeeClauses.join(" AND ")}
       ORDER BY u.id ASC`,
    )
    .all(...employeeParams) as Row[];
  const includedIds = employeeRows.map((row) => Number(row.id));
  const leaveRows = db
    .prepare(
      `SELECT lr.id, lr.employee_id, lr.type, lr.start_date, lr.end_date, lr.status,
              p.first_name, p.last_name
       FROM leave_requests lr
       JOIN employee_profiles p ON p.user_id = lr.employee_id
       WHERE lr.status = 'approved' AND lr.start_date <= ? AND lr.end_date >= ?
       ORDER BY lr.start_date ASC, lr.id ASC`,
    )
    .all(weekEnd, input.weekStart) as Row[];
  const included = new Set(includedIds);
  const leave: ScheduleLeaveEntry[] = leaveRows
    .filter((row) => included.has(Number(row.employee_id)))
    .map((row) => ({
      id: Number(row.id),
      employeeId: Number(row.employee_id),
      employeeName: `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim(),
      type: String(row.type) as ScheduleLeaveEntry["type"],
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      status: "approved",
    }));
  const unavailable = getUnavailableForEmployees(includedIds, input.weekStart, weekEnd);

  return {
    weekStart: input.weekStart,
    weekEnd,
    locationId: input.locationId ?? null,
    shifts,
    openShifts,
    leave,
    unavailable,
  };
}

export function listCalendar(
  userId: number,
  weekStart: string,
): {
  weekStart: string;
  weekEnd: string;
  shifts: ShiftRecord[];
  totals: { shiftCount: number; totalMinutes: number; totalHours: number };
  leave: Array<{
    id: number;
    type: string;
    startDate: string;
    endDate: string;
    status: string;
  }>;
  unavailable: Array<{ date: string; source: "date_block" | "weekly_unavailable" }>;
  openShifts: ShiftRecord[];
  coworkers: CoworkerOption[];
} {
  const db = getDb();
  const weekEnd = addDays(weekStart, 6);
  const rows = db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date >= ? AND s.work_date <= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .all(userId, weekStart, weekEnd) as Row[];
  const shiftIds = rows.map((row) => Number(row.id));
  const pendingOfferShiftIds = new Set<number>();
  const pendingSwapShiftIds = new Set<number>();
  if (shiftIds.length > 0) {
    const placeholders = shiftIds.map(() => "?").join(",");
    const offerRows = db
      .prepare(
        `SELECT DISTINCT shift_id FROM shift_offers
         WHERE status = 'pending' AND shift_id IN (${placeholders})`,
      )
      .all(...shiftIds) as Row[];
    for (const row of offerRows) pendingOfferShiftIds.add(Number(row.shift_id));
    const swapRows = db
      .prepare(
        `SELECT DISTINCT requester_shift_id FROM shift_swaps
         WHERE status IN ('pending', 'accepted') AND requester_id = ?
           AND requester_shift_id IN (${placeholders})`,
      )
      .all(userId, ...shiftIds) as Row[];
    for (const row of swapRows) pendingSwapShiftIds.add(Number(row.requester_shift_id));
  }
  const shifts = rows.map((row) =>
    mapShiftRow(row, {
      offerPending: pendingOfferShiftIds.has(Number(row.id)),
      swapPending: pendingSwapShiftIds.has(Number(row.id)),
    }),
  );
  const totalMinutes = shifts.reduce((sum, shift) => sum + shift.durationMinutes, 0);
  const leaveRows = db
    .prepare(
      `SELECT id, type, start_date, end_date, status FROM leave_requests
       WHERE employee_id = ? AND status = 'approved' AND start_date <= ? AND end_date >= ?
       ORDER BY start_date ASC, id ASC`,
    )
    .all(userId, weekEnd, weekStart) as Row[];
  const profile = db
    .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
    .get(userId) as Row | undefined;
  const primaryLocationId = profile ? Number(profile.primary_location_id) : -1;
  const openRows = db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.status = 'published' AND s.employee_id IS NULL AND s.location_id = ?
         AND s.work_date >= ? AND s.work_date <= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .all(primaryLocationId, weekStart, weekEnd) as Row[];
  const coworkerRows = db
    .prepare(
      `SELECT u.id, p.first_name, p.last_name, p.primary_location_id
       FROM users u JOIN employee_profiles p ON p.user_id = u.id
       WHERE u.active = 1 AND u.id != ?
       ORDER BY u.id ASC`,
    )
    .all(userId) as Row[];
  return {
    weekStart,
    weekEnd,
    shifts,
    totals: {
      shiftCount: shifts.length,
      totalMinutes,
      totalHours: totalMinutes / 60,
    },
    leave: leaveRows.map((row) => ({
      id: Number(row.id),
      type: String(row.type),
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      status: String(row.status),
    })),
    unavailable: getOwnUnavailableForWeek(userId, weekStart, weekEnd),
    openShifts: openRows.map((row) => mapShiftRow(row)),
    coworkers: coworkerRows.map((row) => ({
      id: Number(row.id),
      name: `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim(),
      firstName: String(row.first_name ?? ""),
      lastName: String(row.last_name ?? ""),
      primaryLocationId: Number(row.primary_location_id),
    })),
  };
}

export function listPublishedAssignedShiftsForEmployeeOnDate(
  userId: number,
  date: string,
): ShiftRecord[] {
  const rows = getDb()
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date = ?
       ORDER BY s.start_time ASC, s.id ASC`,
    )
    .all(userId, date) as Row[];
  return rows.map((row) => mapShiftRow(row));
}

export function listUpcomingShiftsForUser(userId: number, today: string): ShiftRecord[] {
  const rows = getDb()
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date >= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .all(userId, today) as Row[];
  return rows.map((row) => mapShiftRow(row));
}
