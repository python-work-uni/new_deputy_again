import { ApiError } from "./errors";
import { expectString, parseOptionalQueryInt } from "./validation";
import {
  formatsValidDate,
  isValidTimeString,
  todayInTimezone,
  weekBounds,
  weekdayIndexMondayFirst,
} from "./rostering";
import { getBusinessSettings } from "./store";

export function expectTimeString(value: unknown, field: string): string {
  const text = expectString(value, field, { maxLength: 5 });
  if (!isValidTimeString(text)) {
    throw new ApiError(400, `${field} must be a valid HH:MM time`);
  }
  return text;
}

export async function parseWeekStartParam(raw: string | null): Promise<string> {
  if (raw === null || raw.trim() === "") {
    const timezone = (await getBusinessSettings()).timezone || "Australia/Sydney";
    return weekBounds(todayInTimezone(timezone), "monday").startDate;
  }
  const value = raw.trim();
  if (!formatsValidDate(value)) {
    throw new ApiError(400, "weekStart must be a valid date (YYYY-MM-DD)");
  }
  if (weekdayIndexMondayFirst(value) !== 0) {
    throw new ApiError(400, "weekStart must be a Monday");
  }
  return value;
}

export function parseOptionalWeekStartParam(raw: string | null): string | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const value = raw.trim();
  if (!formatsValidDate(value)) {
    throw new ApiError(400, "weekStart must be a valid date (YYYY-MM-DD)");
  }
  if (weekdayIndexMondayFirst(value) !== 0) {
    throw new ApiError(400, "weekStart must be a Monday");
  }
  return value;
}

export function parseOptionalNote(value: unknown, field = "note"): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 1000) throw new ApiError(400, `${field} is too long`);
  return trimmed.length > 0 ? trimmed : null;
}

export function parseOptionalText(value: unknown, field = "note"): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 1000) throw new ApiError(400, `${field} is too long`);
  return trimmed;
}

export function parseQueryId(raw: string | null, field: string): number | undefined {
  return parseOptionalQueryInt(raw, field);
}
