import { getDb } from "./db";
import { ApiError } from "./errors";
import {
  WEEKDAY_NAMES,
  addDays,
  timeToMinutes,
  weekdayNameOf,
} from "./rostering";
import type { AvailabilityWeeklyEntry, DateBlockRecord, ShiftWarning } from "./rostering-types";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

function mapDateBlock(row: Row): DateBlockRecord {
  return { id: Number(row.id), date: String(row.date) };
}

export async function getWeeklyAvailability(employeeId: number): Promise<AvailabilityWeeklyEntry[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      "SELECT weekday, available, start_time, end_time FROM availability_weekly WHERE employee_id = ?",
    )
    .bind(employeeId)
    .all<Row>();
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

export async function getDateBlocks(employeeId: number): Promise<DateBlockRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT id, date FROM availability_date_blocks WHERE employee_id = ? ORDER BY date ASC, id ASC")
    .bind(employeeId)
    .all<Row>();
  return rows.map(mapDateBlock);
}

export async function getAvailability(employeeId: number): Promise<{
  employeeId: number;
  weekly: AvailabilityWeeklyEntry[];
  dateBlocks: DateBlockRecord[];
}> {
  return {
    employeeId,
    weekly: await getWeeklyAvailability(employeeId),
    dateBlocks: await getDateBlocks(employeeId),
  };
}

export async function replaceWeeklyAvailability(
  employeeId: number,
  weekly: AvailabilityWeeklyEntry[],
): Promise<Awaited<ReturnType<typeof getAvailability>>> {
  const db = await getDb();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db.prepare("DELETE FROM availability_weekly WHERE employee_id = ?").bind(employeeId),
  ];
  for (const entry of weekly) {
    statements.push(
      db
        .prepare(
          `INSERT INTO availability_weekly (employee_id, weekday, available, start_time, end_time, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          employeeId,
          entry.weekday,
          entry.available ? 1 : 0,
          entry.startTime,
          entry.endTime,
          now,
          now,
        ),
    );
  }
  await db.batch(statements);
  return getAvailability(employeeId);
}

export async function addDateBlock(employeeId: number, date: string): Promise<DateBlockRecord> {
  const db = await getDb();
  const existing = await db
    .prepare("SELECT id FROM availability_date_blocks WHERE employee_id = ? AND date = ?")
    .bind(employeeId, date)
    .first<Row>();
  if (existing) {
    throw new ApiError(409, "This date is already marked unavailable");
  }
  const result = await db
    .prepare("INSERT INTO availability_date_blocks (employee_id, date, created_at) VALUES (?, ?, ?)")
    .bind(employeeId, date, new Date().toISOString())
    .run();
  return { id: Number(result.lastInsertRowid), date };
}

export async function deleteDateBlock(blockId: number, requesterId: number): Promise<void> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, employee_id FROM availability_date_blocks WHERE id = ?")
    .bind(blockId)
    .first<Row>();
  if (!row) throw new ApiError(404, "Date block not found");
  if (Number(row.employee_id) !== requesterId) {
    throw new ApiError(403, "You can only remove your own unavailable dates");
  }
  await db.prepare("DELETE FROM availability_date_blocks WHERE id = ?").bind(blockId).run();
}

/** Fetch availability context for warning/marker computation. */
export async function getEmployeeWeeklyMap(
  employeeId: number,
): Promise<Map<string, AvailabilityWeeklyEntry>> {
  const entries = await getWeeklyAvailability(employeeId);
  return new Map(entries.map((entry) => [entry.weekday, entry]));
}

export async function hasDateBlock(employeeId: number, date: string): Promise<boolean> {
  const db = await getDb();
  return Boolean(
    await db
      .prepare("SELECT id FROM availability_date_blocks WHERE employee_id = ? AND date = ?")
      .bind(employeeId, date)
      .first(),
  );
}

export async function computeShiftWarnings(input: {
  employeeId: number | null;
  date: string;
  startTime: string;
  endTime: string;
}): Promise<ShiftWarning[]> {
  if (input.employeeId === null) return [];
  const warnings: ShiftWarning[] = [];

  if (await hasDateBlock(input.employeeId, input.date)) {
    warnings.push({
      code: "unavailable_date",
      message: `Employee is marked unavailable on ${input.date}`,
    });
  }

  const weekday = weekdayNameOf(input.date);
  const rule = (await getWeeklyAvailability(input.employeeId)).find(
    (entry) => entry.weekday === weekday,
  );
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

export async function getOwnUnavailableForWeek(
  employeeId: number,
  weekStart: string,
  weekEnd: string,
): Promise<Array<{ date: string; source: "date_block" | "weekly_unavailable" }>> {
  const db = await getDb();
  const blocks = new Set(
    (
      await db
        .prepare(
          "SELECT date FROM availability_date_blocks WHERE employee_id = ? AND date >= ? AND date <= ?",
        )
        .bind(employeeId, weekStart, weekEnd)
        .all<Row>()
    ).map((row) => String(row.date)),
  );
  const weekly = await getEmployeeWeeklyMap(employeeId);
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

export async function getUnavailableForEmployees(
  employeeIds: number[],
  weekStart: string,
  weekEnd: string,
): Promise<Array<{ employeeId: number; date: string; source: "date_block" | "weekly_unavailable" }>> {
  if (employeeIds.length === 0) return [];
  const db = await getDb();
  const result: Array<{ employeeId: number; date: string; source: "date_block" | "weekly_unavailable" }> = [];
  for (const employeeId of employeeIds) {
    const blocks = new Set(
      (
        await db
          .prepare(
            "SELECT date FROM availability_date_blocks WHERE employee_id = ? AND date >= ? AND date <= ?",
          )
          .bind(employeeId, weekStart, weekEnd)
          .all<Row>()
      ).map((row) => String(row.date)),
    );
    const weekly = await getEmployeeWeeklyMap(employeeId);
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

export async function assertEmployeeExists(employeeId: number): Promise<void> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT u.id FROM users u JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?",
    )
    .bind(employeeId)
    .first();
  if (!row) throw new ApiError(404, "Employee not found");
}
