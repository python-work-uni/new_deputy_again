import type { SQLOutputValue } from "node:sqlite";
import { getDb, withTransaction } from "./db";
import { ApiError } from "./errors";
import {
  WEEKDAY_NAMES,
  addDays,
  timeToMinutes,
  weekdayNameOf,
} from "./rostering";
import type { AvailabilityWeeklyEntry, DateBlockRecord, ShiftWarning } from "./rostering-types";

type Row = Record<string, SQLOutputValue>;

function mapDateBlock(row: Row): DateBlockRecord {
  return { id: Number(row.id), date: String(row.date) };
}

export function getWeeklyAvailability(employeeId: number): AvailabilityWeeklyEntry[] {
  const rows = getDb()
    .prepare(
      "SELECT weekday, available, start_time, end_time FROM availability_weekly WHERE employee_id = ?",
    )
    .all(employeeId) as Row[];
  const byDay = new Map<string, Row>();
  for (const row of rows) byDay.set(String(row.weekday), row);
  return WEEKDAY_NAMES.map((weekday) => {
    const row = byDay.get(weekday);
    if (!row) {
      return { weekday, available: true, startTime: null, endTime: null };
    }
    const available = Number(row.available) === 1;
    return {
      weekday,
      available,
      startTime: row.start_time === null || row.start_time === undefined ? null : String(row.start_time),
      endTime: row.end_time === null || row.end_time === undefined ? null : String(row.end_time),
    };
  });
}

export function getDateBlocks(employeeId: number): DateBlockRecord[] {
  const rows = getDb()
    .prepare("SELECT id, date FROM availability_date_blocks WHERE employee_id = ? ORDER BY date ASC, id ASC")
    .all(employeeId) as Row[];
  return rows.map(mapDateBlock);
}

export function getAvailability(employeeId: number): {
  employeeId: number;
  weekly: AvailabilityWeeklyEntry[];
  dateBlocks: DateBlockRecord[];
} {
  return {
    employeeId,
    weekly: getWeeklyAvailability(employeeId),
    dateBlocks: getDateBlocks(employeeId),
  };
}

export function replaceWeeklyAvailability(
  employeeId: number,
  weekly: AvailabilityWeeklyEntry[],
): ReturnType<typeof getAvailability> {
  const db = getDb();
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare("DELETE FROM availability_weekly WHERE employee_id = ?").run(employeeId);
    const insert = db.prepare(
      `INSERT INTO availability_weekly (employee_id, weekday, available, start_time, end_time, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const entry of weekly) {
      insert.run(
        employeeId,
        entry.weekday,
        entry.available ? 1 : 0,
        entry.startTime,
        entry.endTime,
        now,
        now,
      );
    }
  });
  return getAvailability(employeeId);
}

export function addDateBlock(employeeId: number, date: string): DateBlockRecord {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM availability_date_blocks WHERE employee_id = ? AND date = ?")
    .get(employeeId, date) as Row | undefined;
  if (existing) {
    throw new ApiError(409, "This date is already marked unavailable");
  }
  const result = db
    .prepare("INSERT INTO availability_date_blocks (employee_id, date, created_at) VALUES (?, ?, ?)")
    .run(employeeId, date, new Date().toISOString());
  return { id: Number(result.lastInsertRowid), date };
}

export function deleteDateBlock(blockId: number, requesterId: number): void {
  const db = getDb();
  const row = db
    .prepare("SELECT id, employee_id FROM availability_date_blocks WHERE id = ?")
    .get(blockId) as Row | undefined;
  if (!row) throw new ApiError(404, "Date block not found");
  if (Number(row.employee_id) !== requesterId) {
    throw new ApiError(403, "You can only remove your own unavailable dates");
  }
  db.prepare("DELETE FROM availability_date_blocks WHERE id = ?").run(blockId);
}

/** Fetch availability context for warning/marker computation. */
export function getEmployeeWeeklyMap(employeeId: number): Map<string, AvailabilityWeeklyEntry> {
  const entries = getWeeklyAvailability(employeeId);
  return new Map(entries.map((entry) => [entry.weekday, entry]));
}

export function hasDateBlock(employeeId: number, date: string): boolean {
  return Boolean(
    getDb()
      .prepare("SELECT id FROM availability_date_blocks WHERE employee_id = ? AND date = ?")
      .get(employeeId, date),
  );
}

export function computeShiftWarnings(input: {
  employeeId: number | null;
  date: string;
  startTime: string;
  endTime: string;
}): ShiftWarning[] {
  if (input.employeeId === null) return [];
  const warnings: ShiftWarning[] = [];

  if (hasDateBlock(input.employeeId, input.date)) {
    warnings.push({
      code: "unavailable_date",
      message: `Employee is marked unavailable on ${input.date}`,
    });
  }

  const weekday = weekdayNameOf(input.date);
  const rule = getWeeklyAvailability(input.employeeId).find((entry) => entry.weekday === weekday);
  if (rule) {
    if (!rule.available) {
      warnings.push({
        code: "availability",
        message: `Employee is not available on ${capitalize(weekday)}`,
      });
    } else if (rule.startTime && rule.endTime) {
      const shiftStart = timeToMinutes(input.startTime);
      const shiftEnd = timeToMinutes(input.endTime);
      const availableStart = timeToMinutes(rule.startTime);
      const availableEnd = timeToMinutes(rule.endTime);
      const crossesMidnight = shiftEnd <= shiftStart;
      if (crossesMidnight || shiftStart < availableStart || shiftEnd > availableEnd) {
        warnings.push({
          code: "availability",
          message: `Shift is outside availability hours (${rule.startTime}–${rule.endTime})`,
        });
      }
    }
  }
  return warnings;
}

export function capitalize(value: string): string {
  return value.length > 0 ? `${value[0].toUpperCase()}${value.slice(1)}` : value;
}

export function getOwnUnavailableForWeek(
  employeeId: number,
  weekStart: string,
  weekEnd: string,
): Array<{ date: string; source: "date_block" | "weekly_unavailable" }> {
  const blocks = new Set(
    (
      getDb()
        .prepare(
          "SELECT date FROM availability_date_blocks WHERE employee_id = ? AND date >= ? AND date <= ?",
        )
        .all(employeeId, weekStart, weekEnd) as Row[]
    ).map((row) => String(row.date)),
  );
  const weekly = getEmployeeWeeklyMap(employeeId);
  const result: Array<{ date: string; source: "date_block" | "weekly_unavailable" }> = [];
  let date = weekStart;
  for (let i = 0; i < 7; i += 1) {
    if (blocks.has(date)) {
      result.push({ date, source: "date_block" });
    } else {
      const rule = weekly.get(weekdayNameOf(date));
      if (rule && !rule.available) {
        result.push({ date, source: "weekly_unavailable" });
      }
    }
    date = addDays(date, 1);
  }
  return result;
}

export function getUnavailableForEmployees(
  employeeIds: number[],
  weekStart: string,
  weekEnd: string,
): Array<{ employeeId: number; date: string; source: "date_block" | "weekly_unavailable" }> {
  if (employeeIds.length === 0) return [];
  const db = getDb();
  const result: Array<{ employeeId: number; date: string; source: "date_block" | "weekly_unavailable" }> = [];
  for (const employeeId of employeeIds) {
    const blocks = new Set(
      (
        db
          .prepare(
            "SELECT date FROM availability_date_blocks WHERE employee_id = ? AND date >= ? AND date <= ?",
          )
          .all(employeeId, weekStart, weekEnd) as Row[]
      ).map((row) => String(row.date)),
    );
    const weekly = getEmployeeWeeklyMap(employeeId);
    let date = weekStart;
    for (let i = 0; i < 7; i += 1) {
      if (blocks.has(date)) {
        result.push({ employeeId, date, source: "date_block" });
      } else {
        const rule = weekly.get(weekdayNameOf(date));
        if (rule && !rule.available) {
          result.push({ employeeId, date, source: "weekly_unavailable" });
        }
      }
      date = addDays(date, 1);
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.employeeId - b.employeeId);
}

export function assertEmployeeExists(employeeId: number): void {
  const row = getDb()
    .prepare(
      "SELECT u.id FROM users u JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?",
    )
    .get(employeeId);
  if (!row) throw new ApiError(404, "Employee not found");
}
