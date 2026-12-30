import { ApiError } from "./errors";
import {
  DEFAULT_TIMEZONE,
  addDays,
  formatsValidDate,
  intervalsOverlap,
  validateShiftTiming,
  weekdayIndexMondayFirst,
} from "./rostering";

export const WEEKDAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type WeekdayName = (typeof WEEKDAY_ORDER)[number];

export interface PlainTemplateSlot {
  areaId: number;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  activeDays: readonly string[] | string;
}

export interface ExpandedTemplateCandidate {
  date: string;
  areaId: number;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}

export interface TemplateSlotIdentityInput {
  locationId: number;
  date: string;
  areaId: number;
  startTime: string;
  endTime: string;
  breakMinutes: number;
}

export interface CopyWeekAssigneeInput {
  sourceEmployeeId: number | null;
  employee: { id?: number; active?: boolean } | null;
  hasApprovedLeaveOnTargetDate: boolean;
  targetDate: string;
  startTime: string;
  endTime: string;
  existingShifts: Array<{
    employeeId?: number | string | null;
    date?: string | null;
    startTime?: string | null;
    endTime?: string | null;
  }>;
  earlierAssignedCopies: Array<{
    employeeId?: number | string | null;
    date?: string | null;
    startTime?: string | null;
    endTime?: string | null;
  }>;
  timezone?: string;
}

export interface CopyWeekAssigneeResult {
  employeeId: number | null;
  reason: "inactive" | "leave" | "conflict" | null;
}

function isValidWeekdayName(value: unknown): value is WeekdayName {
  return typeof value === "string" && (WEEKDAY_ORDER as readonly string[]).includes(value);
}

/** Validate active weekdays (non-empty unique lowercase names) and return them Monday-Sunday. */
export function normalizeActiveDays(input: unknown): WeekdayName[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new ApiError(400, "activeDays must be a non-empty array of weekdays");
  }
  const seen = new Set<string>();
  for (const day of input) {
    if (!isValidWeekdayName(day)) {
      throw new ApiError(400, "activeDays must contain valid lowercase weekday names");
    }
    if (seen.has(day)) {
      throw new ApiError(400, "activeDays must not contain duplicate weekdays");
    }
    seen.add(day);
  }
  return WEEKDAY_ORDER.filter((day) => seen.has(day));
}

/** Serialize validated active weekdays into the canonical Monday-Sunday bit string. */
export function serializeActiveDays(input: unknown): string {
  const days = normalizeActiveDays(input);
  const active = new Set<string>(days);
  return WEEKDAY_ORDER.map((day) => (active.has(day) ? "1" : "0")).join("");
}

/** Parse the canonical seven-character active-days bit string into ordered weekday names. */
export function parseActiveDays(bits: unknown): WeekdayName[] {
  if (typeof bits !== "string" || bits.length !== 7 || !/^[01]{7}$/.test(bits) || !bits.includes("1")) {
    throw new ApiError(400, "active_days must be a seven-character Monday-Sunday bit string with at least one active day");
  }
  return WEEKDAY_ORDER.filter((_, index) => bits[index] === "1");
}

function activeDaysBits(input: readonly string[] | string): string {
  if (typeof input === "string") {
    parseActiveDays(input);
    return input;
  }
  return serializeActiveDays(input);
}

/**
 * Expand template slots across the Monday-Sunday week containing weekStart.
 * Emits one candidate per active weekday, in slot order then date order.
 */
export function expandTemplateSlotsForWeek(
  weekStart: string,
  slots: readonly PlainTemplateSlot[],
): ExpandedTemplateCandidate[] {
  if (
    typeof weekStart !== "string" ||
    !formatsValidDate(weekStart) ||
    weekdayIndexMondayFirst(weekStart) !== 0
  ) {
    throw new ApiError(400, "weekStart must be a valid Monday date (YYYY-MM-DD)");
  }
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const expanded: ExpandedTemplateCandidate[] = [];
  for (const slot of slots) {
    const bits = activeDaysBits(slot.activeDays);
    for (let index = 0; index < 7; index += 1) {
      if (bits[index] !== "1") continue;
      expanded.push({
        date: dates[index],
        areaId: Number(slot.areaId),
        startTime: String(slot.startTime),
        endTime: String(slot.endTime),
        breakMinutes: Number(slot.breakMinutes),
      });
    }
  }
  return expanded;
}

/** Exact deterministic identity for an existing slot/candidate shift. */
export function templateSlotIdentity(input: TemplateSlotIdentityInput): string {
  return [
    input.locationId,
    input.date,
    input.areaId,
    input.startTime,
    input.endTime,
    input.breakMinutes,
  ].join("|");
}

/** Filter candidates whose exact slot identity already exists; preserve candidate order. */
export function dedupeTemplateCandidates<T extends TemplateSlotIdentityInput>(
  candidates: readonly T[],
  existing: readonly TemplateSlotIdentityInput[],
): {
  toCreate: T[];
  skippedCount: number;
} {
  const existingIds = new Set(existing.map((item) => templateSlotIdentity(item)));
  const toCreate: T[] = [];
  let skippedCount = 0;
  for (const candidate of candidates) {
    if (existingIds.has(templateSlotIdentity(candidate))) {
      skippedCount += 1;
    } else {
      toCreate.push(candidate);
    }
  }
  return { toCreate, skippedCount };
}

function overlapsShift(
  target: { date: string; startTime: string; endTime: string },
  other: { date?: string | null; startTime?: string | null; endTime?: string | null },
  timezone: string,
): boolean {
  if (
    typeof other.date !== "string" ||
    typeof other.startTime !== "string" ||
    typeof other.endTime !== "string"
  ) {
    return false;
  }
  const a = validateShiftTiming({
    date: target.date,
    startTime: target.startTime,
    endTime: target.endTime,
    breakMinutes: 0,
    timezone,
  });
  const b = validateShiftTiming({
    date: other.date,
    startTime: other.startTime,
    endTime: other.endTime,
    breakMinutes: 0,
    timezone,
  });
  if (!a.ok || !b.ok || !a.startAt || !a.endAt || !b.startAt || !b.endAt) return false;
  return intervalsOverlap(a.startAt, a.endAt, b.startAt, b.endAt);
}

/**
 * Decide whether a copied source shift keeps its employee on the target date.
 * Precedence: inactive/missing employee > approved leave > hard interval conflict.
 */
export function resolveCopyWeekAssignee(input: CopyWeekAssigneeInput): CopyWeekAssigneeResult {
  if (input.sourceEmployeeId === null || input.sourceEmployeeId === undefined) {
    return { employeeId: null, reason: null };
  }
  if (!input.employee || input.employee.active !== true) {
    return { employeeId: null, reason: "inactive" };
  }
  if (input.hasApprovedLeaveOnTargetDate) {
    return { employeeId: null, reason: "leave" };
  }
  const timezone = input.timezone ?? DEFAULT_TIMEZONE;
  const sourceEmployeeId = Number(input.sourceEmployeeId);
  const allShifts = [...input.existingShifts, ...input.earlierAssignedCopies];
  for (const shift of allShifts) {
    if (shift.employeeId === null || shift.employeeId === undefined) continue;
    if (Number(shift.employeeId) !== sourceEmployeeId) continue;
    if (
      overlapsShift(
        { date: input.targetDate, startTime: input.startTime, endTime: input.endTime },
        shift,
        timezone,
      )
    ) {
      return { employeeId: null, reason: "conflict" };
    }
  }
  return { employeeId: sourceEmployeeId, reason: null };
}
