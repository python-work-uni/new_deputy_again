// Pure rostering domain helpers (no DB/React imports). All business dates and
// clock times are Australia/Sydney local values unless a timezone is passed.

export type Weekday = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

export const WEEKDAY_NAMES: Weekday[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

export const DEFAULT_TIMEZONE = "Australia/Sydney";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isValidDateString(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

export function isValidTimeString(time: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Monday=0 ... Sunday=6 */
export function weekdayIndexMondayFirst(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (dow + 6) % 7;
}

export function weekdayNameOf(date: string): Weekday {
  return WEEKDAY_NAMES[weekdayIndexMondayFirst(date)];
}

export function formatsValidDate(date: string): boolean {
  if (!isValidDateString(date)) return false;
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function zoneOffsetMs(instantMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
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

/** Convert a local calendar date + HH:MM clock time in `timezone` to a UTC ISO string. DST-safe. */
export function localToUtc(
  date: string,
  time: string,
  timezone: string = DEFAULT_TIMEZONE,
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

/** Convert a UTC ISO timestamp to local date/time parts in `timezone`. */
export function utcToLocal(
  iso: string,
  timezone: string = DEFAULT_TIMEZONE,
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

export function todayInTimezone(timezone: string = DEFAULT_TIMEZONE): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = part.value;
  }
  return `${values.year}-${values.month}-${values.day}`;
}

export function weekBounds(
  date: string,
  weekStart: Weekday | string = "monday",
): { startDate: string; endDate: string; days: string[] } {
  const rawStart = String(weekStart).toLowerCase();
  const found = (WEEKDAY_NAMES as readonly string[]).indexOf(rawStart);
  const startIdx = found >= 0 ? found : 0;
  const current = weekdayIndexMondayFirst(date);
  const diff = (current - startIdx + 7) % 7;
  const startDate = addDays(date, -diff);
  const days = Array.from({ length: 7 }, (_, index) => addDays(startDate, index));
  return { startDate, endDate: days[6], days };
}

export function shiftSpanMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end > start) return end - start;
  if (end < start) return end + 24 * 60 - start;
  return 0;
}

export function shiftDurationMinutes(startTime: string, endTime: string, breakMinutes: number): number {
  return shiftSpanMinutes(startTime, endTime) - breakMinutes;
}

export interface ShiftTimingInput {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes?: number;
  timezone?: string;
}

export interface ShiftTimingResult {
  ok: boolean;
  errors: string[];
  durationMinutes?: number;
  startAt?: string;
  endAt?: string;
}

export function validateShiftTiming(input: ShiftTimingInput): ShiftTimingResult {
  const errors: string[] = [];
  const breakMinutes = input.breakMinutes ?? 0;
  const timezone = input.timezone ?? DEFAULT_TIMEZONE;

  if (!isValidDateString(input.date)) {
    errors.push("Date must be a valid YYYY-MM-DD date");
  }
  if (!isValidTimeString(input.startTime)) {
    errors.push("Start time must be a valid HH:MM time");
  }
  if (!isValidTimeString(input.endTime)) {
    errors.push("End time must be a valid HH:MM time");
  }
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0) {
    errors.push("Unpaid break must be a non-negative integer");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  if (input.startTime === input.endTime) {
    errors.push("End time must be different from start time");
  }
  const span = shiftSpanMinutes(input.startTime, input.endTime);
  if (span > 24 * 60) {
    errors.push("Shift duration must be 24 hours or less");
  }
  if (Number.isInteger(breakMinutes) && breakMinutes >= span) {
    errors.push("Unpaid break must be less than the shift duration");
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const endDate = input.endTime < input.startTime ? addDays(input.date, 1) : input.date;
  return {
    ok: true,
    errors: [],
    durationMinutes: span - breakMinutes,
    startAt: localToUtc(input.date, input.startTime, timezone),
    endAt: localToUtc(endDate, input.endTime, timezone),
  };
}

export function intervalsOverlap(
  aStart: string | Date,
  aEnd: string | Date,
  bStart: string | Date,
  bEnd: string | Date,
): boolean {
  const toMs = (value: string | Date): number =>
    value instanceof Date ? value.getTime() : Date.parse(value);
  const aS = toMs(aStart);
  const aE = toMs(aEnd);
  const bS = toMs(bStart);
  const bE = toMs(bEnd);
  return aS < bE && bS < aE;
}

export function leaveDaysInclusive(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  const diff = Math.round((end - start) / 86_400_000) + 1;
  return diff > 0 ? diff : 0;
}

export function formatTime12h(time: string): string {
  const [hoursRaw, minutesRaw] = time.split(":").map(Number);
  const hours = Number.isFinite(hoursRaw) ? hoursRaw : 0;
  const minutes = Number.isFinite(minutesRaw) ? minutesRaw : 0;
  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${pad(minutes)} ${suffix}`;
}

export function formatShiftDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export const LEAVE_TYPE_LABELS: Record<string, string> = {
  annual: "Annual",
  sick: "Sick/Personal",
  unpaid: "Unpaid",
};
