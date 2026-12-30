import { getDb } from "./db";
import { ApiError } from "./errors";
import { isValidTimeString, shiftSpanMinutes } from "./rostering";
import {
  normalizeActiveDays,
  parseActiveDays,
  serializeActiveDays,
  type WeekdayName,
} from "./schedule-template";
import { expectInteger, hasOwn, rejectUnknownKeys } from "./validation";

type Row = Record<string, unknown>;

export interface WeekTemplateSlot {
  id: number;
  areaId: number;
  areaName: string;
  areaColour: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  activeDays: WeekdayName[];
}

export interface WeekTemplateSlotInput {
  areaId: number;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  activeDays: WeekdayName[];
}

const TEMPLATE_FIELDS = [
  "areaId",
  "startTime",
  "endTime",
  "breakMinutes",
  "activeDays",
] as const;

const SLOT_SELECT = "SELECT w.id, w.area_id, a.name AS area_name, a.colour AS area_colour, " +
  "w.start_time, w.end_time, w.break_minutes, w.active_days " +
  "FROM week_template_slots w JOIN areas a ON a.id = w.area_id";

function mapSlotRow(row: Row): WeekTemplateSlot {
  return {
    id: Number(row.id),
    areaId: Number(row.area_id),
    areaName: String(row.area_name),
    areaColour: String(row.area_colour),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    breakMinutes: Number(row.break_minutes),
    activeDays: parseActiveDays(String(row.active_days)),
  };
}

function expectBodyObject(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError(400, `${label} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

function expectSafeAreaId(value: unknown): number {
  const areaId = expectInteger(value, "areaId", { min: 1 });
  if (!Number.isSafeInteger(areaId)) {
    throw new ApiError(400, "areaId must be a positive integer");
  }
  return areaId;
}

function expectClockTime(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} is required`);
  }
  const text = value.trim();
  if (!isValidTimeString(text)) {
    throw new ApiError(400, `${field} must be a valid HH:MM time`);
  }
  return text;
}

function expectBreakMinutes(value: unknown, spanMinutes: number): number {
  const breakMinutes = expectInteger(value, "breakMinutes", { min: 0 });
  if (!Number.isSafeInteger(breakMinutes)) {
    throw new ApiError(400, "breakMinutes must be an integer");
  }
  if (breakMinutes >= spanMinutes) {
    throw new ApiError(400, "breakMinutes must be less than the shift duration");
  }
  return breakMinutes;
}

function validateTiming(
  startTimeInput: unknown,
  endTimeInput: unknown,
  breakMinutesInput: unknown,
): { startTime: string; endTime: string; breakMinutes: number } {
  const startTime = expectClockTime(startTimeInput, "startTime");
  const endTime = expectClockTime(endTimeInput, "endTime");
  if (startTime === endTime) {
    throw new ApiError(400, "endTime must be different from startTime");
  }
  const span = shiftSpanMinutes(startTime, endTime);
  if (span > 24 * 60) {
    throw new ApiError(400, "Template slot duration must be 24 hours or less");
  }
  const breakMinutes = expectBreakMinutes(breakMinutesInput, span);
  return { startTime, endTime, breakMinutes };
}

async function assertAreaExists(areaId: number): Promise<void> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id FROM areas WHERE id = ?")
    .bind(areaId)
    .first<Row>();
  if (!row) throw new ApiError(400, "Area does not exist");
}

async function getSlotById(id: number): Promise<WeekTemplateSlot | null> {
  const db = await getDb();
  const row = await db
    .prepare(SLOT_SELECT + " WHERE w.id = ?")
    .bind(id)
    .first<Row>();
  return row ? mapSlotRow(row) : null;
}

export async function listWeekTemplateSlots(): Promise<WeekTemplateSlot[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      SLOT_SELECT +
        " ORDER BY w.area_id ASC, w.start_time ASC, w.end_time ASC, w.id ASC",
    )
    .all<Row>();
  return rows.map(mapSlotRow);
}

export async function createWeekTemplateSlot(input: unknown): Promise<WeekTemplateSlot> {
  const body = expectBodyObject(input, "Request body");
  rejectUnknownKeys(body, TEMPLATE_FIELDS);
  const areaId = expectSafeAreaId(body.areaId);
  const activeDays = normalizeActiveDays(body.activeDays);
  const activeBits = serializeActiveDays(activeDays);
  if (!hasOwn(body, "startTime")) throw new ApiError(400, "startTime is required");
  if (!hasOwn(body, "endTime")) throw new ApiError(400, "endTime is required");
  const timing = validateTiming(
    body.startTime,
    body.endTime,
    hasOwn(body, "breakMinutes") ? body.breakMinutes : 0,
  );
  await assertAreaExists(areaId);
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(areaId, timing.startTime, timing.endTime, timing.breakMinutes, activeBits, now, now)
    .run();
  const created = await getSlotById(Number(result.lastInsertRowid));
  if (!created) throw new ApiError(500, "Could not load the saved template slot");
  return created;
}

export async function updateWeekTemplateSlot(id: number, input: unknown): Promise<WeekTemplateSlot> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, "Invalid template slot id");
  }
  const body = expectBodyObject(input, "Request body");
  rejectUnknownKeys(body, TEMPLATE_FIELDS);
  const existing = await getSlotById(id);
  if (!existing) throw new ApiError(404, "Template slot not found");

  const areaId = hasOwn(body, "areaId") ? expectSafeAreaId(body.areaId) : existing.areaId;
  const startInput = hasOwn(body, "startTime") ? body.startTime : existing.startTime;
  const endInput = hasOwn(body, "endTime") ? body.endTime : existing.endTime;
  const breakInput = hasOwn(body, "breakMinutes") ? body.breakMinutes : existing.breakMinutes;
  const activeDays = hasOwn(body, "activeDays")
    ? normalizeActiveDays(body.activeDays)
    : existing.activeDays;
  const activeBits = serializeActiveDays(activeDays);
  const timing = validateTiming(startInput, endInput, breakInput);
  if (hasOwn(body, "areaId")) {
    await assertAreaExists(areaId);
  }
  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE week_template_slots
          SET area_id = ?, start_time = ?, end_time = ?, break_minutes = ?, active_days = ?, updated_at = ?
        WHERE id = ?`,
    )
    .bind(areaId, timing.startTime, timing.endTime, timing.breakMinutes, activeBits, now, id)
    .run();
  const updated = await getSlotById(id);
  if (!updated) throw new ApiError(404, "Template slot not found");
  return updated;
}

export async function deleteWeekTemplateSlot(
  id: number,
): Promise<{ ok: true; deletedSlotId: number }> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, "Invalid template slot id");
  }
  const existing = await getSlotById(id);
  if (!existing) throw new ApiError(404, "Template slot not found");
  const db = await getDb();
  await db.prepare("DELETE FROM week_template_slots WHERE id = ?").bind(id).run();
  return { ok: true, deletedSlotId: id };
}
