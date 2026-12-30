import { getDb } from "./db";
import { ApiError } from "./errors";
import { getBusinessSettings, getStaffById, locationExists } from "./store";
import { notificationStatement } from "./notifications-store";
import {
  getOwnUnavailableForWeek,
  getUnavailableForEmployees,
  computeShiftWarnings,
} from "./availability-store";
import {
  addDays,
  formatsValidDate,
  intervalsOverlap,
  shiftDurationMinutes,
  validateShiftTiming,
  weekdayIndexMondayFirst,
} from "./rostering";
import {
  computeScheduleCosts,
  type ScheduleCosts,
} from "./schedule-cost";
import {
  dedupeTemplateCandidates,
  expandTemplateSlotsForWeek,
  resolveCopyWeekAssignee,
  templateSlotIdentity,
} from "./schedule-template";
import { listWeekTemplateSlots } from "./week-template-store";
import { expectEnum, expectInteger, rejectUnknownKeys } from "./validation";
import type {
  OpenShiftRequestRecord,
  ScheduleLeaveEntry,
  ShiftRecord,
  ShiftStatus,
  ShiftWarning,
  UnavailableEntry,
  CoworkerOption,
} from "./rostering-types";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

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

async function timezone(): Promise<string> {
  return (await getBusinessSettings()).timezone || "Australia/Sydney";
}

function employeeFullName(row: Row): string | null {
  if (row.employee_id === null || row.employee_id === undefined) return null;
  const first = String(row.first_name ?? "").trim();
  const last = String(row.last_name ?? "").trim();
  const full = `${first} ${last}`.trim();
  return full || (row.employee_email ? String(row.employee_email) : `Employee ${row.employee_id}`);
}

export async function mapShiftRow(
  row: Row,
  opts: { offerPending?: boolean; swapPending?: boolean } = {},
): Promise<ShiftRecord> {
  const tz = await timezone();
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
      : await computeShiftWarnings({ employeeId, date, startTime, endTime });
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

export async function getShiftRowById(shiftId: number): Promise<Row | null> {
  const db = await getDb();
  return db
    .prepare(`${SHIFT_SELECT} WHERE s.id = ?`)
    .bind(shiftId)
    .first<Row>();
}

export async function getShiftById(shiftId: number): Promise<ShiftRecord | null> {
  const row = await getShiftRowById(shiftId);
  return row ? mapShiftRow(row) : null;
}

export async function getShiftWithWarnings(
  shiftId: number,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] } | null> {
  const shift = await getShiftById(shiftId);
  if (!shift) return null;
  return { shift, warnings: shift.warnings };
}

export async function findOverlappingShift(
  employeeId: number,
  date: string,
  startTime: string,
  endTime: string,
  excludeIds: number[] = [],
): Promise<Row | null> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT s.id, s.work_date, s.start_time, s.end_time, s.break_minutes, s.employee_id, s.location_id, s.area_id, s.status
       FROM shifts s WHERE s.employee_id = ?`,
    )
    .bind(employeeId)
    .all<Row>();
  const tz = await timezone();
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

export async function findApprovedLeaveOnDate(
  employeeId: number,
  date: string,
): Promise<Row | null> {
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT id, type, start_date, end_date, status FROM leave_requests
       WHERE employee_id = ? AND status = 'approved' AND start_date <= ? AND end_date >= ?
       LIMIT 1`,
    )
    .bind(employeeId, date, date)
    .first<Row>();
  return row ?? null;
}

export async function assertNoHardConflicts(input: {
  employeeId: number | null;
  date: string;
  startTime: string;
  endTime: string;
  excludeShiftIds?: number[];
  label?: string;
}): Promise<void> {
  if (input.employeeId === null) return;
  const prefix = input.label ? `${input.label}: ` : "";
  const overlap = await findOverlappingShift(
    input.employeeId,
    input.date,
    input.startTime,
    input.endTime,
    input.excludeShiftIds ?? [],
  );
  if (overlap) {
    throw new ApiError(409, `${prefix}Shift overlaps another shift for this employee`);
  }
  const leave = await findApprovedLeaveOnDate(input.employeeId, input.date);
  if (leave) {
    throw new ApiError(409, `${prefix}Employee has approved leave on this date`);
  }
}

export async function countLinkedTimesheetEntries(shiftId: number): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT COUNT(*) AS count FROM timesheet_entries WHERE shift_id = ?")
    .bind(shiftId)
    .first<Row>();
  return Number(row?.count ?? 0);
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

export async function assertTiming(input: {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}): Promise<void> {
  const result = validateShiftTiming({ ...input, timezone: await timezone() });
  if (!result.ok) {
    throw new ApiError(400, result.errors.join("; ") || "Invalid shift timing");
  }
}

export async function getActiveEmployeeOrNull(employeeId: number): Promise<{
  id: number;
  active: boolean;
  firstName: string;
  lastName: string;
  primaryLocationId: number;
} | null> {
  const staff = await getStaffById(employeeId);
  if (!staff) return null;
  return {
    id: staff.id,
    active: staff.active,
    firstName: staff.firstName,
    lastName: staff.lastName,
    primaryLocationId: staff.primaryLocationId,
  };
}

export async function createShift(
  input: ShiftWriteInput,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  await assertTiming(input);
  if (input.employeeId !== null) {
    const employee = await getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    await assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
    });
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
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
      ),
  ];
  if (input.status === "published" && input.employeeId !== null) {
    statements.push(
      db
        .prepare(
          `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
           VALUES (?, 'shift_published', ?, ?, 'shift', (SELECT id FROM shifts ORDER BY id DESC LIMIT 1), NULL, ?)`,
        )
        .bind(
          input.employeeId,
          "New shift published",
          `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
          now,
        ),
    );
  }
  const results = await db.batch(statements);
  const id = results[0].lastInsertRowid;
  const shift = (await getShiftById(id))!;
  return { shift, warnings: shift.warnings };
}

export async function updateShift(
  shiftId: number,
  input: ShiftWriteInput,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  const existing = await getShiftRowById(shiftId);
  if (!existing) throw new ApiError(404, "Shift not found");
  await assertTiming(input);
  if (
    String(existing.status) === "published" &&
    input.status === "draft" &&
    (await countLinkedTimesheetEntries(shiftId)) > 0
  ) {
    throw new ApiError(
      409,
      "Shift has linked timesheet entries and cannot be moved to draft",
    );
  }
  if (input.employeeId !== null) {
    const employee = await getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    await assertNoHardConflicts({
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
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `UPDATE shifts SET employee_id = ?, location_id = ?, area_id = ?, work_date = ?,
           start_time = ?, end_time = ?, break_minutes = ?, notes = ?, status = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(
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
      ),
  ];
  if (changed && input.status === "published") {
    if (
      before.status === "published" &&
      before.employeeId !== null &&
      before.employeeId !== input.employeeId
    ) {
      statements.push(
        notificationStatement(db, {
          userId: before.employeeId,
          type: "shift_changed",
          title: "Shift updated",
          body: `Your shift on ${input.date} has been reassigned.`,
          entityType: "shift",
          entityId: shiftId,
        }),
      );
    }
    if (input.employeeId !== null) {
      statements.push(
        notificationStatement(db, {
          userId: input.employeeId,
          type: "shift_changed",
          title: "Shift updated",
          body: `Your shift on ${input.date} is now ${input.startTime}–${input.endTime}.`,
          entityType: "shift",
          entityId: shiftId,
        }),
      );
    }
  }
  await db.batch(statements);
  const shift = (await getShiftById(shiftId))!;
  return { shift, warnings: shift.warnings };
}

export async function duplicateShift(
  sourceId: number,
  overrides: {
    date?: string;
    startTime?: string;
    endTime?: string;
    employeeId?: number | null;
    status?: ShiftStatus;
  },
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  const existing = await getShiftRowById(sourceId);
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
  await assertTiming(input);
  if (input.employeeId !== null) {
    const employee = await getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(400, "Employee is inactive");
    await assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
    });
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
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
      ),
  ];
  if (input.status === "published" && input.employeeId !== null) {
    statements.push(
      db
        .prepare(
          `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
           VALUES (?, 'shift_published', ?, ?, 'shift', (SELECT id FROM shifts ORDER BY id DESC LIMIT 1), NULL, ?)`,
        )
        .bind(
          input.employeeId,
          "New shift published",
          `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
          now,
        ),
    );
  }
  const results = await db.batch(statements);
  const id = results[0].lastInsertRowid;
  const shift = (await getShiftById(id))!;
  return { shift, warnings: shift.warnings };
}

export async function cloneShift(
  sourceId: number,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  if (!Number.isSafeInteger(sourceId) || sourceId <= 0) {
    throw new ApiError(400, "Invalid shift id");
  }
  const existing = await getShiftRowById(sourceId);
  if (!existing) throw new ApiError(404, "Shift not found");
  const db = await getDb();
  const now = new Date().toISOString();
  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
      )
      .bind(
        Number(existing.location_id),
        Number(existing.area_id),
        String(existing.work_date),
        String(existing.start_time),
        String(existing.end_time),
        Number(existing.break_minutes),
        String(existing.notes ?? ""),
        now,
        now,
      ),
  ]);
  const shift = (await getShiftById(Number(inserted?.lastInsertRowid ?? 0)))!;
  return { shift, warnings: [] };
}

export async function deleteShift(shiftId: number): Promise<{ ok: true }> {
  const existing = await getShiftRowById(shiftId);
  if (!existing) throw new ApiError(404, "Shift not found");
  const status = String(existing.status);
  const employeeId =
    existing.employee_id === null || existing.employee_id === undefined
      ? null
      : Number(existing.employee_id);
  if ((await countLinkedTimesheetEntries(shiftId)) > 0) {
    throw new ApiError(409, "Shift has linked timesheet entries and cannot be deleted");
  }
  const db = await getDb();
  const statements: SqlStatement[] = [
    db.prepare("DELETE FROM shifts WHERE id = ?").bind(shiftId),
  ];
  if (status === "published" && employeeId !== null) {
    statements.push(
      notificationStatement(db, {
        userId: employeeId,
        type: "shift_cancelled",
        title: "Shift cancelled",
        body: `Your shift on ${String(existing.work_date)} has been cancelled.`,
        entityType: "shift",
        entityId: shiftId,
      }),
    );
  }
  await db.batch(statements);
  return { ok: true };
}

export async function publishShift(
  shiftId: number,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  const row = await getShiftRowById(shiftId);
  if (!row) throw new ApiError(404, "Shift not found");
  if (String(row.status) === "published") {
    const shift = (await getShiftById(shiftId))!;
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
  await assertTiming(input);
  if (input.employeeId !== null) {
    const employee = await getActiveEmployeeOrNull(input.employeeId);
    if (!employee || !employee.active) {
      throw new ApiError(409, "Assigned employee is not active");
    }
    await assertNoHardConflicts({
      employeeId: input.employeeId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      excludeShiftIds: [shiftId],
    });
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare("UPDATE shifts SET status = 'published', updated_at = ? WHERE id = ?")
      .bind(now, shiftId),
  ];
  if (input.employeeId !== null) {
    statements.push(
      notificationStatement(db, {
        userId: input.employeeId,
        type: "shift_published",
        title: "New shift published",
        body: `You have a published shift on ${input.date} from ${input.startTime} to ${input.endTime}.`,
        entityType: "shift",
        entityId: shiftId,
      }),
    );
  }
  await db.batch(statements);
  const shift = (await getShiftById(shiftId))!;
  return { shift, warnings: shift.warnings };
}

export async function unpublishShift(
  shiftId: number,
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[] }> {
  const row = await getShiftRowById(shiftId);
  if (!row) throw new ApiError(404, "Shift not found");
  if (String(row.status) !== "draft") {
    if ((await countLinkedTimesheetEntries(shiftId)) > 0) {
      throw new ApiError(409, "Shift has linked timesheet entries and cannot be unpublished");
    }
    const db = await getDb();
    await db
      .prepare("UPDATE shifts SET status = 'draft', updated_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), shiftId)
      .run();
  }
  const shift = (await getShiftById(shiftId))!;
  return { shift, warnings: shift.warnings };
}

function requireValidWeekStart(value: unknown): string {
  if (
    typeof value !== "string" ||
    !formatsValidDate(value) ||
    weekdayIndexMondayFirst(value) !== 0
  ) {
    throw new ApiError(400, "weekStart must be a valid Monday date (YYYY-MM-DD)");
  }
  return value;
}

function requireMutationBody(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ApiError(400, "Request body must be a JSON object");
  }
  const body = input as Record<string, unknown>;
  rejectUnknownKeys(body, allowed);
  return body;
}

async function requireExistingLocation(value: unknown): Promise<number> {
  const locationId = expectInteger(value, "locationId", { min: 1 });
  if (!Number.isSafeInteger(locationId)) {
    throw new ApiError(400, "locationId must be a positive integer");
  }
  if (!(await locationExists(locationId))) {
    throw new ApiError(400, "Location does not exist");
  }
  return locationId;
}

export async function loadDefaultShifts(input: {
  weekStart: string;
  locationId: number;
}): Promise<{ createdCount: number; skippedCount: number; shifts: ShiftRecord[] }> {
  const body = requireMutationBody(input, ["weekStart", "locationId"]);
  const weekStart = requireValidWeekStart(body.weekStart);
  const locationId = await requireExistingLocation(body.locationId);
  const weekEnd = addDays(weekStart, 6);
  const slots = await listWeekTemplateSlots();
  const expanded = expandTemplateSlotsForWeek(weekStart, slots).map((candidate) => ({
    locationId,
    ...candidate,
  }));
  const db = await getDb();
  const existingRows = await db
    .prepare(
      `SELECT location_id, work_date, area_id, start_time, end_time, break_minutes
         FROM shifts
        WHERE location_id = ? AND work_date >= ? AND work_date <= ?`,
    )
    .bind(locationId, weekStart, weekEnd)
    .all<Row>();
  const existing = existingRows.map((row) => ({
    locationId: Number(row.location_id),
    date: String(row.work_date),
    areaId: Number(row.area_id),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    breakMinutes: Number(row.break_minutes),
  }));
  const { toCreate, skippedCount } = dedupeTemplateCandidates(expanded, existing);
  if (toCreate.length === 0) {
    return { createdCount: 0, skippedCount, shifts: [] };
  }
  const now = new Date().toISOString();
  const statements = toCreate.map((candidate) =>
    db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (NULL, ?, ?, ?, ?, ?, ?, '', 'draft', ?, ?)`,
      )
      .bind(
        candidate.locationId,
        candidate.areaId,
        candidate.date,
        candidate.startTime,
        candidate.endTime,
        candidate.breakMinutes,
        now,
        now,
      ),
  );
  const results = await db.batch(statements);
  const shifts: ShiftRecord[] = [];
  for (const result of results) {
    const shift = await getShiftById(Number(result.lastInsertRowid));
    if (shift) shifts.push(shift);
  }
  return { createdCount: shifts.length, skippedCount, shifts };
}

export type CopyPreviousWeekMode = "slots" | "assigned";

export interface CopyWeekUnassignedEntry {
  sourceShiftId: number;
  date: string;
  employeeId: number;
  employeeName: string;
  reason: "inactive" | "leave" | "conflict";
}

export async function copyPreviousWeek(input: {
  weekStart: string;
  locationId: number;
  mode: CopyPreviousWeekMode;
}): Promise<{
  mode: CopyPreviousWeekMode;
  createdCount: number;
  skippedExistingCount: number;
  created: ShiftRecord[];
  unassigned: CopyWeekUnassignedEntry[];
}> {
  const body = requireMutationBody(input, ["weekStart", "locationId", "mode"]);
  const weekStart = requireValidWeekStart(body.weekStart);
  const locationId = await requireExistingLocation(body.locationId);
  const mode = expectEnum(body.mode, "mode", ["slots", "assigned"] as const);
  const db = await getDb();
  const prevStart = addDays(weekStart, -7);
  const prevEnd = addDays(weekStart, -1);
  const weekEnd = addDays(weekStart, 6);
  const sourceRows = await db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.location_id = ? AND s.work_date >= ? AND s.work_date <= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .bind(locationId, prevStart, prevEnd)
    .all<Row>();
  if (sourceRows.length === 0) {
    return {
      mode,
      createdCount: 0,
      skippedExistingCount: 0,
      created: [],
      unassigned: [],
    };
  }
  const targetRows = await db
    .prepare(
      `SELECT work_date, area_id, start_time, end_time, break_minutes
         FROM shifts
        WHERE location_id = ? AND work_date >= ? AND work_date <= ?`,
    )
    .bind(locationId, weekStart, weekEnd)
    .all<Row>();
  const existingTargetIds = new Set(
    targetRows.map((row) =>
      templateSlotIdentity({
        locationId,
        date: String(row.work_date),
        areaId: Number(row.area_id),
        startTime: String(row.start_time),
        endTime: String(row.end_time),
        breakMinutes: Number(row.break_minutes),
      }),
    ),
  );

  const tz = await timezone();
  const sourceEmployeeIds = Array.from(
    new Set(
      sourceRows
        .map((row) =>
          row.employee_id === null || row.employee_id === undefined
            ? null
            : Number(row.employee_id),
        )
        .filter((value): value is number => value !== null),
    ),
  );
  const employees = new Map<number, { id: number; active: boolean } | null>();
  const employeeShifts: Array<{
    employeeId: number;
    date: string;
    startTime: string;
    endTime: string;
  }> = [];
  const approvedLeaves: Array<{ employeeId: number; startDate: string; endDate: string }> = [];
  if (sourceEmployeeIds.length > 0) {
    const placeholders = sourceEmployeeIds.map(() => "?").join(",");
    const employeeRows = await db
      .prepare(`SELECT id, active FROM users WHERE id IN (${placeholders})`)
      .bind(...sourceEmployeeIds)
      .all<Row>();
    for (const employeeId of sourceEmployeeIds) {
      employees.set(employeeId, null);
    }
    for (const row of employeeRows) {
      employees.set(Number(row.id), {
        id: Number(row.id),
        active: Number(row.active) === 1,
      });
    }
    const overlapRows = await db
      .prepare(
        `SELECT employee_id, work_date, start_time, end_time
           FROM shifts
          WHERE employee_id IN (${placeholders})
            AND work_date >= ? AND work_date <= ?`,
      )
      .bind(...sourceEmployeeIds, addDays(weekStart, -1), addDays(weekStart, 7))
      .all<Row>();
    for (const row of overlapRows) {
      employeeShifts.push({
        employeeId: Number(row.employee_id),
        date: String(row.work_date),
        startTime: String(row.start_time),
        endTime: String(row.end_time),
      });
    }
    const leaveRows = await db
      .prepare(
        `SELECT employee_id, start_date, end_date
           FROM leave_requests
          WHERE status = 'approved' AND employee_id IN (${placeholders})
            AND start_date <= ? AND end_date >= ?`,
      )
      .bind(...sourceEmployeeIds, weekEnd, weekStart)
      .all<Row>();
    for (const row of leaveRows) {
      approvedLeaves.push({
        employeeId: Number(row.employee_id),
        startDate: String(row.start_date),
        endDate: String(row.end_date),
      });
    }
  }

  const now = new Date().toISOString();
  const plans: Array<{
    employeeId: number | null;
    areaId: number;
    date: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    notes: string;
  }> = [];
  const unassigned: CopyWeekUnassignedEntry[] = [];
  const earlierAssignedCopies: Array<{
    employeeId: number;
    date: string;
    startTime: string;
    endTime: string;
  }> = [];
  let skippedExistingCount = 0;

  for (const row of sourceRows) {
    const targetDate = addDays(String(row.work_date), 7);
    const areaId = Number(row.area_id);
    const startTime = String(row.start_time);
    const endTime = String(row.end_time);
    const breakMinutes = Number(row.break_minutes);
    const identity = templateSlotIdentity({
      locationId,
      date: targetDate,
      areaId,
      startTime,
      endTime,
      breakMinutes,
    });
    if (existingTargetIds.has(identity)) {
      skippedExistingCount += 1;
      continue;
    }
    const sourceEmployeeId =
      row.employee_id === null || row.employee_id === undefined
        ? null
        : Number(row.employee_id);
    let employeeId: number | null = null;
    if (mode === "assigned" && sourceEmployeeId !== null) {
      const hasApprovedLeaveOnTargetDate = approvedLeaves.some(
        (leave) =>
          leave.employeeId === sourceEmployeeId &&
          leave.startDate <= targetDate &&
          leave.endDate >= targetDate,
      );
      const resolved = resolveCopyWeekAssignee({
        sourceEmployeeId,
        employee: employees.get(sourceEmployeeId) ?? null,
        hasApprovedLeaveOnTargetDate,
        targetDate,
        startTime,
        endTime,
        existingShifts: employeeShifts,
        earlierAssignedCopies,
        timezone: tz,
      });
      employeeId = resolved.employeeId;
      if (employeeId !== null) {
        earlierAssignedCopies.push({
          employeeId,
          date: targetDate,
          startTime,
          endTime,
        });
      } else if (sourceEmployeeId !== null && resolved.reason !== null) {
        unassigned.push({
          sourceShiftId: Number(row.id),
          date: targetDate,
          employeeId: sourceEmployeeId,
          employeeName:
            employeeFullName(row) ?? `Employee ${sourceEmployeeId}`,
          reason: resolved.reason,
        });
      }
    }
    plans.push({
      employeeId,
      areaId,
      date: targetDate,
      startTime,
      endTime,
      breakMinutes,
      notes: String(row.notes ?? ""),
    });
  }

  if (plans.length === 0) {
    return {
      mode,
      createdCount: 0,
      skippedExistingCount,
      created: [],
      unassigned,
    };
  }
  const statements = plans.map((plan) =>
    db
      .prepare(
        `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                             break_minutes, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`,
      )
      .bind(
        plan.employeeId,
        locationId,
        plan.areaId,
        plan.date,
        plan.startTime,
        plan.endTime,
        plan.breakMinutes,
        plan.notes,
        now,
        now,
      ),
  );
  const results = await db.batch(statements);
  const created: ShiftRecord[] = [];
  for (const result of results) {
    const shift = await getShiftById(Number(result.lastInsertRowid));
    if (shift) created.push(shift);
  }
  return {
    mode,
    createdCount: created.length,
    skippedExistingCount,
    created,
    unassigned,
  };
}

export async function listDraftShiftsInWeek(
  weekStart: string,
  locationId?: number,
): Promise<Row[]> {
  const weekEnd = addDays(weekStart, 6);
  const params: Array<string | number> = [weekStart, weekEnd];
  let where = "s.work_date >= ? AND s.work_date <= ? AND s.status = 'draft'";
  if (locationId !== undefined) {
    where += " AND s.location_id = ?";
    params.push(locationId);
  }
  const db = await getDb();
  return db
    .prepare(`${SHIFT_SELECT} WHERE ${where} ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`)
    .bind(...params)
    .all<Row>();
}

export type PublishAllMode = "assigned" | "assigned_and_delete_unassigned" | "all";

export interface PublishAllDraftsResult {
  mode: PublishAllMode;
  published: number;
  shifts: ShiftRecord[];
  warnings: ShiftWarning[];
  assignedPublished: number;
  openPublished: number;
  unassignedDeleted: number;
  unassignedRemaining: number;
}

export async function publishAllDrafts(input: {
  weekStart: string;
  locationId?: number | null;
  mode?: PublishAllMode | null;
}): Promise<PublishAllDraftsResult> {
  const body = requireMutationBody(input, ["weekStart", "locationId", "mode"]);
  const weekStart = requireValidWeekStart(body.weekStart);
  let locationId: number | undefined;
  if (body.locationId !== undefined && body.locationId !== null) {
    locationId = await requireExistingLocation(body.locationId);
  }
  const mode: PublishAllMode =
    body.mode === undefined
      ? "assigned"
      : expectEnum(body.mode, "mode", [
          "assigned",
          "assigned_and_delete_unassigned",
          "all",
        ] as const);

  const drafts = await listDraftShiftsInWeek(weekStart, locationId);
  const assignedRows = drafts.filter(
    (row) => row.employee_id !== null && row.employee_id !== undefined,
  );
  const unassignedRows = drafts.filter(
    (row) => row.employee_id === null || row.employee_id === undefined,
  );

  for (const row of assignedRows) {
    const draftId = Number(row.id);
    const employeeId =
      row.employee_id === null || row.employee_id === undefined
        ? null
        : Number(row.employee_id);
    const timing = {
      date: String(row.work_date),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      breakMinutes: Number(row.break_minutes),
    };
    await assertTiming(timing);
    if (employeeId !== null) {
      const employee = await getActiveEmployeeOrNull(employeeId);
      if (!employee || !employee.active) {
        throw new ApiError(409, "Assigned employee is inactive");
      }
      await assertNoHardConflicts({
        employeeId,
        date: timing.date,
        startTime: timing.startTime,
        endTime: timing.endTime,
        excludeShiftIds: [draftId],
      });
    }
  }
  if (mode === "all") {
    for (const row of unassignedRows) {
      await assertTiming({
        date: String(row.work_date),
        startTime: String(row.start_time),
        endTime: String(row.end_time),
        breakMinutes: Number(row.break_minutes),
      });
    }
  }
  if (mode === "assigned_and_delete_unassigned" && unassignedRows.length > 0) {
    const db = await getDb();
    const ids = unassignedRows.map((row) => Number(row.id));
    const placeholders = ids.map(() => "?").join(",");
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM timesheet_entries WHERE shift_id IN (${placeholders})`,
      )
      .bind(...ids)
      .first<Row>();
    if (Number(row?.count ?? 0) > 0) {
      throw new ApiError(
        409,
        "Unassigned draft has linked timesheet entries and cannot be deleted",
      );
    }
  }

  const assignedPublished = assignedRows.length;
  const openPublished = mode === "all" ? unassignedRows.length : 0;
  const unassignedDeleted =
    mode === "assigned_and_delete_unassigned" ? unassignedRows.length : 0;
  const unassignedRemaining = mode === "assigned" ? unassignedRows.length : 0;

  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];
  for (const row of assignedRows) {
    const id = Number(row.id);
    const employeeId = Number(row.employee_id);
    statements.push(
      db
        .prepare("UPDATE shifts SET status = 'published', updated_at = ? WHERE id = ?")
        .bind(now, id),
      notificationStatement(db, {
        userId: employeeId,
        type: "shift_published",
        title: "New shift published",
        body: `You have a published shift on ${String(row.work_date)} from ${String(row.start_time)} to ${String(row.end_time)}.`,
        entityType: "shift",
        entityId: id,
      }),
    );
  }
  if (mode === "assigned_and_delete_unassigned") {
    for (const row of unassignedRows) {
      statements.push(
        db.prepare("DELETE FROM shifts WHERE id = ?").bind(Number(row.id)),
      );
    }
  }
  if (mode === "all") {
    for (const row of unassignedRows) {
      statements.push(
        db
          .prepare("UPDATE shifts SET status = 'published', updated_at = ? WHERE id = ?")
          .bind(now, Number(row.id)),
      );
    }
  }
  if (statements.length > 0) {
    await db.batch(statements);
  }

  const shifts: ShiftRecord[] = [];
  for (const row of assignedRows) {
    const shift = await getShiftById(Number(row.id));
    if (shift) shifts.push(shift);
  }
  if (mode === "all") {
    for (const row of unassignedRows) {
      const shift = await getShiftById(Number(row.id));
      if (shift) shifts.push(shift);
    }
  }
  return {
    mode,
    published: assignedPublished + openPublished,
    shifts,
    warnings: [],
    assignedPublished,
    openPublished,
    unassignedDeleted,
    unassignedRemaining,
  };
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

export async function listOpenShiftRequests(shiftId: number): Promise<OpenShiftRequestRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT r.*, p.first_name, p.last_name
       FROM open_shift_requests r
       LEFT JOIN employee_profiles p ON p.user_id = r.employee_id
       WHERE r.shift_id = ?
       ORDER BY r.created_at ASC, r.id ASC`,
    )
    .bind(shiftId)
    .all<Row>();
  return rows.map(mapOpenShiftRequestRow);
}

export async function createOpenShiftRequest(
  shiftId: number,
  user: { id: number; role: string },
): Promise<{ request: OpenShiftRequestRecord }> {
  if (user.role !== "employee") {
    throw new ApiError(403, "Only employees can request open shifts");
  }
  const db = await getDb();
  const shift = await db
    .prepare("SELECT id, employee_id, location_id, status FROM shifts WHERE id = ?")
    .bind(shiftId)
    .first<Row>();
  if (!shift) throw new ApiError(404, "Shift not found");
  const open = String(shift.status) === "published" && (shift.employee_id === null || shift.employee_id === undefined);
  if (!open) throw new ApiError(409, "Shift is not open for requests");
  const profile = await db
    .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
    .bind(user.id)
    .first<Row>();
  if (!profile || Number(profile.primary_location_id) !== Number(shift.location_id)) {
    throw new ApiError(403, "This open shift is not at your primary location");
  }
  const duplicate = await db
    .prepare(
      "SELECT id FROM open_shift_requests WHERE shift_id = ? AND employee_id = ? AND status = 'pending'",
    )
    .bind(shiftId, user.id)
    .first();
  if (duplicate) throw new ApiError(409, "You already have a pending request for this shift");
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO open_shift_requests (shift_id, employee_id, status, created_at, updated_at)
       VALUES (?, ?, 'pending', ?, ?)`,
    )
    .bind(shiftId, user.id, now, now)
    .run();
  const row = await db
    .prepare(
      `SELECT r.*, p.first_name, p.last_name
       FROM open_shift_requests r
       LEFT JOIN employee_profiles p ON p.user_id = r.employee_id
       WHERE r.id = ?`,
    )
    .bind(Number(result.lastInsertRowid))
    .first<Row>();
  return { request: mapOpenShiftRequestRow(row!) };
}

export async function withdrawOpenShiftRequest(
  shiftId: number,
  user: { id: number; role: string },
): Promise<{ ok: true }> {
  if (user.role !== "employee") {
    throw new ApiError(403, "Only employees can withdraw open shift requests");
  }
  const db = await getDb();
  const shift = await db.prepare("SELECT id FROM shifts WHERE id = ?").bind(shiftId).first();
  if (!shift) throw new ApiError(404, "Shift not found");
  const pending = await db
    .prepare(
      "SELECT id FROM open_shift_requests WHERE shift_id = ? AND employee_id = ? AND status = 'pending'",
    )
    .bind(shiftId, user.id)
    .first<Row>();
  if (!pending) throw new ApiError(404, "No pending request to withdraw for this shift");
  await db
    .prepare(
      "UPDATE open_shift_requests SET status = 'withdrawn', updated_at = ? WHERE id = ?",
    )
    .bind(new Date().toISOString(), Number(pending.id))
    .run();
  return { ok: true };
}

export async function listOpenShiftsForUser(
  user: { id: number; role: string },
  filters: { locationId?: number; weekStart?: string },
): Promise<{ openShifts: ShiftRecord[]; myRequests: Array<{ id: number; shiftId: number; status: string }> }> {
  const db = await getDb();
  const clauses = ["s.status = 'published'", "s.employee_id IS NULL"];
  const params: Array<string | number> = [];
  let effectiveLocationId = filters.locationId;
  if (user.role !== "manager") {
    const profile = await db
      .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
      .bind(user.id)
      .first<Row>();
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
  const rows = await db
    .prepare(
      `${SHIFT_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .bind(...params)
    .all<Row>();
  const requestRows = await db
    .prepare(
      "SELECT id, shift_id, status FROM open_shift_requests WHERE employee_id = ? ORDER BY created_at ASC, id ASC",
    )
    .bind(user.id)
    .all<Row>();
  const openShifts: ShiftRecord[] = [];
  for (const row of rows) {
    openShifts.push(await mapShiftRow(row));
  }
  return {
    openShifts,
    myRequests: requestRows.map((row) => ({
      id: Number(row.id),
      shiftId: Number(row.shift_id),
      status: String(row.status),
    })),
  };
}

export async function assignOpenShift(
  shiftId: number,
  input: { employeeId?: number; requestId?: number },
): Promise<{ shift: ShiftRecord; warnings: ShiftWarning[]; requests: OpenShiftRequestRecord[] }> {
  const db = await getDb();
  const shiftRow = await getShiftRowById(shiftId);
  if (!shiftRow) throw new ApiError(404, "Shift not found");
  const open = String(shiftRow.status) === "published" && (shiftRow.employee_id === null || shiftRow.employee_id === undefined);
  if (!open) throw new ApiError(409, "Shift is not open");

  let targetEmployeeId: number;
  let approvedRequestId: number | null = null;
  if (input.requestId !== undefined) {
    const request = await db
      .prepare("SELECT id, shift_id, employee_id, status FROM open_shift_requests WHERE id = ?")
      .bind(input.requestId)
      .first<Row>();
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
    const employee = await getActiveEmployeeOrNull(input.employeeId);
    if (!employee) throw new ApiError(400, "Employee does not exist");
    if (!employee.active) throw new ApiError(409, "Employee is inactive");
    targetEmployeeId = input.employeeId;
  } else {
    throw new ApiError(400, "employeeId or requestId is required");
  }

  const employee = await getActiveEmployeeOrNull(targetEmployeeId);
  if (!employee) throw new ApiError(400, "Employee does not exist");
  if (!employee.active) throw new ApiError(409, "Employee is inactive");

  const date = String(shiftRow.work_date);
  const startTime = String(shiftRow.start_time);
  const endTime = String(shiftRow.end_time);
  await assertTiming({ date, startTime, endTime, breakMinutes: Number(shiftRow.break_minutes) });
  await assertNoHardConflicts({
    employeeId: targetEmployeeId,
    date,
    startTime,
    endTime,
    excludeShiftIds: [shiftId],
  });
  const warnings = await computeShiftWarnings({ employeeId: targetEmployeeId, date, startTime, endTime });

  const pendingBefore = await db
    .prepare(
      `SELECT id, employee_id FROM open_shift_requests WHERE shift_id = ? AND status = 'pending'`,
    )
    .bind(shiftId)
    .all<Row>();

  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare("UPDATE shifts SET employee_id = ?, status = 'published', updated_at = ? WHERE id = ?")
      .bind(targetEmployeeId, now, shiftId),
  ];
  const toNotifyNotSelected: number[] = [];
  let matchedApprovedRequest = false;
  for (const request of pendingBefore) {
    const requestId = Number(request.id);
    const requestEmployee = Number(request.employee_id);
    if (requestEmployee === targetEmployeeId) {
      statements.push(
        db
          .prepare("UPDATE open_shift_requests SET status = ?, updated_at = ? WHERE id = ?")
          .bind("approved", now, requestId),
      );
      if (approvedRequestId === null) approvedRequestId = requestId;
      if (approvedRequestId === requestId) matchedApprovedRequest = true;
    } else {
      statements.push(
        db
          .prepare("UPDATE open_shift_requests SET status = ?, updated_at = ? WHERE id = ?")
          .bind("not_selected", now, requestId),
      );
      toNotifyNotSelected.push(requestEmployee);
    }
  }
  if (approvedRequestId !== null && !matchedApprovedRequest) {
    statements.push(
      db
        .prepare("UPDATE open_shift_requests SET status = ?, updated_at = ? WHERE id = ?")
        .bind("approved", now, approvedRequestId),
    );
  }
  statements.push(
    notificationStatement(db, {
      userId: targetEmployeeId,
      type: "shift_assigned",
      title: "Shift assigned",
      body: `You have been assigned the shift on ${date} from ${startTime} to ${endTime}.`,
      entityType: "shift",
      entityId: shiftId,
    }),
  );
  for (const requesterId of toNotifyNotSelected) {
    statements.push(
      notificationStatement(db, {
        userId: requesterId,
        type: "open_shift_not_selected",
        title: "Open shift filled",
        body: `The open shift on ${date} from ${startTime} to ${endTime} has been filled by another employee.`,
        entityType: "shift",
        entityId: shiftId,
      }),
    );
  }
  await db.batch(statements);

  const shift = (await getShiftById(shiftId))!;
  return { shift, warnings, requests: await listOpenShiftRequests(shiftId) };
}

// ---------- Schedule / calendar queries ----------

export async function listSchedule(input: {
  role: string;
  weekStart: string;
  locationId?: number;
  employeeId?: number;
  areaId?: number;
  q?: string;
}): Promise<{
  weekStart: string;
  weekEnd: string;
  locationId: number | null;
  shifts: ShiftRecord[];
  openShifts: ShiftRecord[];
  leave: ScheduleLeaveEntry[];
  unavailable: UnavailableEntry[];
  costs?: ScheduleCosts;
}> {
  const db = await getDb();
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
  const rows = await db
    .prepare(
      `${SHIFT_SELECT}${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""}
       ORDER BY s.work_date ASC, s.start_time ASC, s.area_id ASC, s.id ASC`,
    )
    .bind(...params)
    .all<Row>();
  const shifts: ShiftRecord[] = [];
  for (const row of rows) {
    shifts.push(await mapShiftRow(row));
  }
  if (input.role === "manager" && shifts.length > 0) {
    const shiftIds = shifts.map((shift) => shift.id);
    const placeholders = shiftIds.map(() => "?").join(",");
    const linkedRows = await db
      .prepare(
        `SELECT DISTINCT shift_id FROM timesheet_entries WHERE shift_id IN (${placeholders})`,
      )
      .bind(...shiftIds)
      .all<Row>();
    const linkedIds = new Set(linkedRows.map((row) => Number(row.shift_id)));
    for (const shift of shifts) {
      shift.hasLinkedTimesheets = linkedIds.has(shift.id);
    }
  }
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
  const employeeRows = await db
    .prepare(
      `SELECT u.id, p.first_name, p.last_name
       FROM users u JOIN employee_profiles p ON p.user_id = u.id
       WHERE ${employeeClauses.join(" AND ")}
       ORDER BY u.id ASC`,
    )
    .bind(...employeeParams)
    .all<Row>();
  const includedIds = employeeRows.map((row) => Number(row.id));
  const leaveRows = await db
    .prepare(
      `SELECT lr.id, lr.employee_id, lr.type, lr.start_date, lr.end_date, lr.status,
              p.first_name, p.last_name
       FROM leave_requests lr
       JOIN employee_profiles p ON p.user_id = lr.employee_id
       WHERE lr.status = 'approved' AND lr.start_date <= ? AND lr.end_date >= ?
       ORDER BY lr.start_date ASC, lr.id ASC`,
    )
    .bind(weekEnd, input.weekStart)
    .all<Row>();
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
  const unavailable = await getUnavailableForEmployees(includedIds, input.weekStart, weekEnd);

  let costs: ScheduleCosts | undefined;
  if (input.role === "manager") {
    const costClauses = [
      "s.work_date >= ? AND s.work_date <= ?",
      "s.employee_id IS NOT NULL",
    ];
    const costParams: Array<string | number> = [input.weekStart, weekEnd];
    if (input.locationId !== undefined) {
      costClauses.push("s.location_id = ?");
      costParams.push(input.locationId);
    }
    const costRows = await db
      .prepare(
        `SELECT s.work_date, s.start_time, s.end_time, s.break_minutes, s.employee_id,
                COALESCE(p.hourly_rate_cents, 0) AS hourly_rate_cents,
                p.pay_category_id,
                pc.normal_rate_cents, pc.sunday_rate_cents, pc.public_holiday_rate_cents
           FROM shifts s
           LEFT JOIN employee_profiles p ON p.user_id = s.employee_id
           LEFT JOIN pay_categories pc ON pc.id = p.pay_category_id
          WHERE ${costClauses.join(" AND ")}
          ORDER BY s.work_date ASC, s.id ASC`,
      )
      .bind(...costParams)
      .all<Row>();
    const holidayRows = await db
      .prepare("SELECT date FROM public_holidays ORDER BY date ASC, id ASC")
      .all<Row>();
    const publicHolidays = holidayRows.map((row) => String(row.date));
    const hourlyRatesByEmployeeId: Record<string, number> = {};
    const categoryRatesByEmployeeId: Record<
      string,
      {
        normalRateCents: number;
        sundayRateCents: number;
        publicHolidayRateCents: number;
      }
    > = {};
    const costShifts = costRows.map((row) => {
      const employeeId = Number(row.employee_id);
      hourlyRatesByEmployeeId[String(employeeId)] = Number(row.hourly_rate_cents ?? 0);
      if (
        row.pay_category_id !== null &&
        row.pay_category_id !== undefined &&
        row.normal_rate_cents !== null &&
        row.sunday_rate_cents !== null &&
        row.public_holiday_rate_cents !== null
      ) {
        categoryRatesByEmployeeId[String(employeeId)] = {
          normalRateCents: Number(row.normal_rate_cents),
          sundayRateCents: Number(row.sunday_rate_cents),
          publicHolidayRateCents: Number(row.public_holiday_rate_cents),
        };
      }
      const durationMinutes = shiftDurationMinutes(
        String(row.start_time),
        String(row.end_time),
        Number(row.break_minutes ?? 0),
      );
      return {
        date: String(row.work_date),
        durationMinutes: Number.isFinite(durationMinutes) && durationMinutes > 0 ? durationMinutes : 0,
        employeeId,
      };
    });
    costs = computeScheduleCosts({
      weekStart: input.weekStart,
      shifts: costShifts,
      hourlyRatesByEmployeeId,
      categoryRatesByEmployeeId,
      publicHolidays,
    });
  }

  const result: {
    weekStart: string;
    weekEnd: string;
    locationId: number | null;
    shifts: ShiftRecord[];
    openShifts: ShiftRecord[];
    leave: ScheduleLeaveEntry[];
    unavailable: UnavailableEntry[];
    costs?: ScheduleCosts;
  } = {
    weekStart: input.weekStart,
    weekEnd,
    locationId: input.locationId ?? null,
    shifts,
    openShifts,
    leave,
    unavailable,
  };
  if (costs !== undefined) result.costs = costs;
  return result;
}

export async function listCalendar(
  userId: number,
  weekStart: string,
): Promise<{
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
}> {
  const db = await getDb();
  const weekEnd = addDays(weekStart, 6);
  const rows = await db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date >= ? AND s.work_date <= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .bind(userId, weekStart, weekEnd)
    .all<Row>();
  const shiftIds = rows.map((row) => Number(row.id));
  const pendingOfferShiftIds = new Set<number>();
  const pendingSwapShiftIds = new Set<number>();
  if (shiftIds.length > 0) {
    const placeholders = shiftIds.map(() => "?").join(",");
    const offerRows = await db
      .prepare(
        `SELECT DISTINCT shift_id FROM shift_offers
         WHERE status = 'pending' AND shift_id IN (${placeholders})`,
      )
      .bind(...shiftIds)
      .all<Row>();
    for (const row of offerRows) pendingOfferShiftIds.add(Number(row.shift_id));
    const swapRows = await db
      .prepare(
        `SELECT DISTINCT requester_shift_id FROM shift_swaps
         WHERE status IN ('pending', 'accepted') AND requester_id = ?
           AND requester_shift_id IN (${placeholders})`,
      )
      .bind(userId, ...shiftIds)
      .all<Row>();
    for (const row of swapRows) pendingSwapShiftIds.add(Number(row.requester_shift_id));
  }
  const shifts: ShiftRecord[] = [];
  for (const row of rows) {
    shifts.push(
      await mapShiftRow(row, {
        offerPending: pendingOfferShiftIds.has(Number(row.id)),
        swapPending: pendingSwapShiftIds.has(Number(row.id)),
      }),
    );
  }
  const totalMinutes = shifts.reduce((sum, shift) => sum + shift.durationMinutes, 0);
  const leaveRows = await db
    .prepare(
      `SELECT id, type, start_date, end_date, status FROM leave_requests
       WHERE employee_id = ? AND status = 'approved' AND start_date <= ? AND end_date >= ?
       ORDER BY start_date ASC, id ASC`,
    )
    .bind(userId, weekEnd, weekStart)
    .all<Row>();
  const profile = await db
    .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
    .bind(userId)
    .first<Row>();
  const primaryLocationId = profile ? Number(profile.primary_location_id) : -1;
  const openRows = await db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.status = 'published' AND s.employee_id IS NULL AND s.location_id = ?
         AND s.work_date >= ? AND s.work_date <= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .bind(primaryLocationId, weekStart, weekEnd)
    .all<Row>();
  const coworkerRows = await db
    .prepare(
      `SELECT u.id, p.first_name, p.last_name, p.primary_location_id
       FROM users u JOIN employee_profiles p ON p.user_id = u.id
       WHERE u.active = 1 AND u.id != ?
       ORDER BY u.id ASC`,
    )
    .bind(userId)
    .all<Row>();
  const openShifts: ShiftRecord[] = [];
  for (const row of openRows) {
    openShifts.push(await mapShiftRow(row));
  }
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
    unavailable: await getOwnUnavailableForWeek(userId, weekStart, weekEnd),
    openShifts,
    coworkers: coworkerRows.map((row) => ({
      id: Number(row.id),
      name: `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim(),
      firstName: String(row.first_name ?? ""),
      lastName: String(row.last_name ?? ""),
      primaryLocationId: Number(row.primary_location_id),
    })),
  };
}

export async function listPublishedAssignedShiftsForEmployeeOnDate(
  userId: number,
  date: string,
): Promise<ShiftRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date = ?
       ORDER BY s.start_time ASC, s.id ASC`,
    )
    .bind(userId, date)
    .all<Row>();
  const shifts: ShiftRecord[] = [];
  for (const row of rows) {
    shifts.push(await mapShiftRow(row));
  }
  return shifts;
}

export async function listUpcomingShiftsForUser(
  userId: number,
  today: string,
): Promise<ShiftRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `${SHIFT_SELECT}
       WHERE s.employee_id = ? AND s.status = 'published' AND s.work_date >= ?
       ORDER BY s.work_date ASC, s.start_time ASC, s.id ASC`,
    )
    .bind(userId, today)
    .all<Row>();
  const shifts: ShiftRecord[] = [];
  for (const row of rows) {
    shifts.push(await mapShiftRow(row));
  }
  return shifts;
}
