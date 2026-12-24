// Pure timesheet / clock domain helpers (no DB or React imports).
import { DEFAULT_TIMEZONE, formatsValidDate, utcToLocal, weekBounds } from "./rostering";

export type TimesheetStatus = "pending" | "approved" | "rejected";
export type TimesheetAction = "edit" | "approve" | "reject" | "resubmit" | "reopen";

export const MAX_TIMESHEET_NOTES_LENGTH = 1000;
export const MAX_TIMESHEET_SPAN_MINUTES = 24 * 60;
export const LATE_EARLY_GRACE_MINUTES = 5;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function minutesToHours(minutes: number): number {
  return round2(minutes / 60);
}

function parseIsoInstant(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      trimmed,
    )
  ) {
    return null;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export interface TimesheetInput {
  startedAt?: unknown;
  endedAt?: unknown;
  breakMinutes?: unknown;
  notes?: unknown;
  timezone?: string;
}

export interface TimesheetValidationResult {
  ok: boolean;
  errors: string[];
  durationMinutes?: number;
  payableMinutes?: number;
  breakMinutes?: number;
  workDate?: string;
}

export function validateTimesheetInput(input: TimesheetInput): TimesheetValidationResult {
  const errors: string[] = [];
  const timezone = input.timezone ?? DEFAULT_TIMEZONE;

  const startMs = parseIsoInstant(input.startedAt);
  const endMs = parseIsoInstant(input.endedAt);
  if (startMs === null) errors.push("Start time must be a valid date and time");
  if (endMs === null) errors.push("End time must be a valid date and time");

  const rawBreak = input.breakMinutes === undefined ? 0 : input.breakMinutes;
  const breakValid = typeof rawBreak === "number" && Number.isInteger(rawBreak) && rawBreak >= 0;
  if (!breakValid) errors.push("Unpaid break must be a non-negative whole number of minutes");

  if (input.notes !== undefined) {
    if (typeof input.notes !== "string") {
      errors.push("Notes must be text");
    } else if (input.notes.length > MAX_TIMESHEET_NOTES_LENGTH) {
      errors.push(`Notes must be ${MAX_TIMESHEET_NOTES_LENGTH} characters or fewer`);
    }
  }

  let durationMinutes: number | undefined;
  let payableMinutes: number | undefined;

  if (startMs !== null && endMs !== null) {
    if (endMs <= startMs) {
      errors.push("End time must be after start time");
    } else {
      const spanMs = endMs - startMs;
      if (spanMs > MAX_TIMESHEET_SPAN_MINUTES * 60_000) {
        errors.push("Timesheet duration must be 24 hours or less");
      }
      durationMinutes = Math.floor(spanMs / 60_000);
      if (durationMinutes <= 0) {
        errors.push("Timesheet must be at least 1 minute long");
      }
      if (breakValid && durationMinutes > 0) {
        const breakMinutes = rawBreak as number;
        if (breakMinutes >= durationMinutes) {
          errors.push("Unpaid break must be less than the time between start and end");
        } else {
          payableMinutes = durationMinutes - breakMinutes;
          if (payableMinutes <= 0) {
            errors.push("Payable time must be greater than zero");
          }
        }
      }
    }
  }

  const workDate =
    startMs !== null && typeof input.startedAt === "string"
      ? utcToLocal(input.startedAt, timezone).date
      : undefined;

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    durationMinutes,
    payableMinutes,
    breakMinutes: rawBreak as number,
    workDate,
  };
}

export interface TimesheetMetricsInput {
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
  scheduledBreakMinutes?: number | null;
  timezone?: string;
}

export interface TimesheetMetrics {
  workDate: string;
  durationMinutes: number;
  payableMinutes: number;
  scheduledPayableMinutes: number | null;
  varianceMinutes: number | null;
  varianceHours: number | null;
  lateMinutes: number;
  earlyMinutes: number;
  isLate: boolean;
  isEarly: boolean;
}

export function computeTimesheetMetrics(input: TimesheetMetricsInput): TimesheetMetrics {
  const timezone = input.timezone ?? DEFAULT_TIMEZONE;
  const startMs = Date.parse(input.startedAt);
  const endMs = Date.parse(input.endedAt);
  const breakMinutes = Number(input.breakMinutes) || 0;
  const durationMinutes = Math.max(0, Math.floor((endMs - startMs) / 60_000));
  const payableMinutes = Math.max(0, durationMinutes - breakMinutes);
  const workDate = utcToLocal(input.startedAt, timezone).date;

  if (input.scheduledStartAt && input.scheduledEndAt) {
    const scheduledStartMs = Date.parse(input.scheduledStartAt);
    const scheduledEndMs = Date.parse(input.scheduledEndAt);
    const scheduledBreak = input.scheduledBreakMinutes ?? 0;
    const scheduledPayableMinutes =
      Math.floor((scheduledEndMs - scheduledStartMs) / 60_000) - scheduledBreak;
    const varianceMinutes = payableMinutes - scheduledPayableMinutes;
    const lateMinutes = Math.max(0, Math.floor((startMs - scheduledStartMs) / 60_000));
    const earlyMinutes = Math.max(0, Math.floor((scheduledEndMs - endMs) / 60_000));
    return {
      workDate,
      durationMinutes,
      payableMinutes,
      scheduledPayableMinutes,
      varianceMinutes,
      varianceHours: round2(varianceMinutes / 60),
      lateMinutes,
      earlyMinutes,
      isLate: lateMinutes > LATE_EARLY_GRACE_MINUTES,
      isEarly: earlyMinutes > LATE_EARLY_GRACE_MINUTES,
    };
  }

  return {
    workDate,
    durationMinutes,
    payableMinutes,
    scheduledPayableMinutes: null,
    varianceMinutes: null,
    varianceHours: null,
    lateMinutes: 0,
    earlyMinutes: 0,
    isLate: false,
    isEarly: false,
  };
}

export interface BreakLike {
  id?: number;
  startedAt: string;
  endedAt?: string | null;
}

export function sumBreakMinutes(
  breaks: BreakLike[],
  opts: { asOf?: string | null } = {},
): number {
  let total = 0;
  for (const item of breaks) {
    const startMs = Date.parse(item.startedAt);
    const endRaw = item.endedAt ?? opts.asOf ?? null;
    const endMs = endRaw === null ? NaN : Date.parse(endRaw);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const minutes = Math.max(0, Math.floor((endMs - startMs) / 60_000));
    total += minutes;
  }
  return total;
}

export interface ClockMetricsInput {
  startedAt: string;
  endedAt?: string | null;
  breaks: BreakLike[];
  asOf?: string | null;
  timezone?: string;
}

export interface ClockMetrics {
  elapsedMinutes: number;
  breakMinutes: number;
  payableMinutes: number;
  isOnBreak: boolean;
  activeBreakId: number | null;
}

export function computeClockMetrics(input: ClockMetricsInput): ClockMetrics {
  const startMs = Date.parse(input.startedAt);
  const reference = input.endedAt ?? input.asOf ?? null;
  const referenceMs = reference === null ? NaN : Date.parse(reference);
  const elapsedMinutes =
    Number.isFinite(startMs) && Number.isFinite(referenceMs)
      ? Math.max(0, Math.floor((referenceMs - startMs) / 60_000))
      : 0;
  const breakMinutes = sumBreakMinutes(input.breaks, { asOf: input.endedAt ?? input.asOf ?? null });
  const payableMinutes = Math.max(0, elapsedMinutes - breakMinutes);
  const active = input.breaks.find(
    (item) => item.endedAt === null || item.endedAt === undefined,
  );
  return {
    elapsedMinutes,
    breakMinutes,
    payableMinutes,
    isOnBreak: Boolean(active),
    activeBreakId: active && active.id !== undefined ? active.id : null,
  };
}

export interface TransitionResult {
  ok: boolean;
  to?: TimesheetStatus;
  error?: string;
}

export function canTransitionTimesheetStatus(
  from: string,
  action: string,
  opts?: { payRunId?: number | null },
): TransitionResult {
  const status = from as TimesheetStatus;
  if (action === "edit") {
    if (status === "pending" || status === "rejected") {
      return { ok: true, to: status };
    }
    return { ok: false, error: "Approved timesheet entries cannot be edited" };
  }
  if (action === "approve") {
    if (status === "pending") return { ok: true, to: "approved" };
    return { ok: false, error: "Only pending timesheet entries can be approved" };
  }
  if (action === "reject") {
    if (status === "pending") return { ok: true, to: "rejected" };
    return { ok: false, error: "Only pending timesheet entries can be rejected" };
  }
  if (action === "resubmit") {
    if (status === "rejected") return { ok: true, to: "pending" };
    return { ok: false, error: "Only rejected timesheet entries can be resubmitted" };
  }
  if (action === "reopen") {
    if (status !== "approved") {
      return { ok: false, error: "Only approved timesheet entries can be reopened" };
    }
    if (opts?.payRunId !== null && opts?.payRunId !== undefined) {
      return {
        ok: false,
        error: "Timesheet entry is locked in a finalised pay run and cannot be reopened",
      };
    }
    return { ok: true, to: "pending" };
  }
  return { ok: false, error: "Unknown timesheet action" };
}

export interface WeekGroup<T> {
  weekStart: string;
  weekEnd: string;
  totalPayableMinutes: number;
  totalPayableHours: number;
  entryIds: number[];
  entries: T[];
}

interface WeekGroupable {
  id: number;
  workDate?: string | null;
  startedAt?: string | null;
  payableMinutes?: number | null;
}

export function groupEntriesByWeek<T extends WeekGroupable>(
  entries: T[],
  opts: { weekStart?: string } = {},
): Array<WeekGroup<T>> {
  const weekStartName = opts.weekStart ?? "monday";
  const groups = new Map<string, { weekStart: string; weekEnd: string; entries: T[] }>();

  for (const entry of entries) {
    let date = typeof entry.workDate === "string" ? entry.workDate : "";
    if (!formatsValidDate(date)) {
      date =
        entry.startedAt && Number.isFinite(Date.parse(entry.startedAt))
          ? utcToLocal(entry.startedAt, DEFAULT_TIMEZONE).date
          : "1970-01-05";
    }
    const bounds = weekBounds(date, weekStartName);
    const existing = groups.get(bounds.startDate);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(bounds.startDate, {
        weekStart: bounds.startDate,
        weekEnd: bounds.endDate,
        entries: [entry],
      });
    }
  }

  const result: Array<WeekGroup<T>> = [];
  for (const group of groups.values()) {
    const sorted = [...group.entries].sort((a, b) => {
      const aMs = a.startedAt && Number.isFinite(Date.parse(a.startedAt)) ? Date.parse(a.startedAt) : 0;
      const bMs = b.startedAt && Number.isFinite(Date.parse(b.startedAt)) ? Date.parse(b.startedAt) : 0;
      if (aMs !== bMs) return aMs - bMs;
      return a.id - b.id;
    });
    const totalPayableMinutes = sorted.reduce(
      (sum, entry) => sum + (Number(entry.payableMinutes) || 0),
      0,
    );
    result.push({
      weekStart: group.weekStart,
      weekEnd: group.weekEnd,
      totalPayableMinutes,
      totalPayableHours: round2(totalPayableMinutes / 60),
      entryIds: sorted.map((entry) => entry.id),
      entries: sorted,
    });
  }

  result.sort((a, b) => (a.weekStart < b.weekStart ? 1 : a.weekStart > b.weekStart ? -1 : 0));
  return result;
}
