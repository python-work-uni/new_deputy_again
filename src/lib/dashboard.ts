// Pure dashboard aggregation helpers (no DB/React imports).
import { addDays, shiftSpanMinutes, timeToMinutes, utcToLocal, weekBounds } from "./rostering";

export interface DashboardDateBounds {
  today: string;
  weekStart: string;
  weekEnd: string;
}

export interface ManagerShiftMetricRow {
  id?: number;
  employeeId: number | null;
  status: "draft" | "published";
  workDate: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  hourlyRateCents: number | null;
}

export interface ManagerShiftMetrics {
  onShiftToday: number;
  scheduledToday: number;
  openShifts: number;
  week: {
    scheduledMinutes: number;
    labourCostCents: number;
    publishedShiftCount: number;
  };
}

export function getDashboardDateBounds(today: string, weekStart = "monday"): DashboardDateBounds {
  const bounds = weekBounds(today, weekStart);
  return { today, weekStart: bounds.startDate, weekEnd: bounds.endDate };
}

function halfUpRatio(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

function payableMinutesForShift(shift: ManagerShiftMetricRow): number {
  const span = shiftSpanMinutes(shift.startTime, shift.endTime);
  const breakMinutes = Number.isFinite(Number(shift.breakMinutes))
    ? Number(shift.breakMinutes)
    : 0;
  return Math.max(0, span - breakMinutes);
}

function isShiftInProgress(shift: ManagerShiftMetricRow, nowMinutes: number): boolean {
  const start = timeToMinutes(shift.startTime);
  const end = timeToMinutes(shift.endTime);
  if (end > start) return nowMinutes >= start && nowMinutes < end;
  if (end < start) return nowMinutes >= start;
  return false;
}

export function calculateManagerShiftMetrics({
  shifts,
  today,
  nowTime,
  weekStart,
}: {
  shifts: ManagerShiftMetricRow[];
  today: string;
  nowTime?: string;
  weekStart?: string;
}): ManagerShiftMetrics {
  const localNow = nowTime ?? utcToLocal(new Date().toISOString()).time;
  const nowMinutes = timeToMinutes(localNow);
  const start = weekStart ?? getDashboardDateBounds(today).weekStart;
  const end = addDays(start, 6);

  let onShiftToday = 0;
  let scheduledToday = 0;
  let openShifts = 0;
  let scheduledMinutes = 0;
  let labourCostCents = 0;
  let publishedShiftCount = 0;

  for (const shift of shifts) {
    if (shift.status !== "published") continue;
    if (shift.employeeId === null) {
      if (shift.workDate >= today) openShifts += 1;
      continue;
    }
    if (shift.workDate === today) {
      scheduledToday += 1;
      if (isShiftInProgress(shift, nowMinutes)) onShiftToday += 1;
    }
    if (shift.workDate >= start && shift.workDate <= end) {
      const payable = payableMinutesForShift(shift);
      const rate =
        shift.hourlyRateCents === null || shift.hourlyRateCents === undefined
          ? 0
          : Number(shift.hourlyRateCents);
      scheduledMinutes += payable;
      labourCostCents += halfUpRatio(payable * (Number.isFinite(rate) ? rate : 0), 60);
      publishedShiftCount += 1;
    }
  }

  return {
    onShiftToday,
    scheduledToday,
    openShifts,
    week: { scheduledMinutes, labourCostCents, publishedShiftCount },
  };
}

export function calculateEmployeeWeekSummary({
  employeeId,
  weekStart,
  shifts,
  entries,
}: {
  employeeId: number;
  weekStart: string;
  shifts: ManagerShiftMetricRow[];
  entries: Array<{
    id?: number;
    employeeId: number;
    workDate: string;
    payableMinutes: number;
    status: "pending" | "approved" | "rejected";
  }>;
}): { scheduledMinutes: number; workedMinutes: number } {
  const weekEnd = addDays(weekStart, 6);
  let scheduledMinutes = 0;
  let workedMinutes = 0;

  for (const shift of shifts) {
    if (
      shift.status !== "published" ||
      shift.employeeId === null ||
      Number(shift.employeeId) !== Number(employeeId)
    ) {
      continue;
    }
    if (shift.workDate < weekStart || shift.workDate > weekEnd) continue;
    scheduledMinutes += payableMinutesForShift(shift);
  }

  for (const entry of entries) {
    if (Number(entry.employeeId) !== Number(employeeId)) continue;
    if (entry.workDate < weekStart || entry.workDate > weekEnd) continue;
    if (entry.status !== "pending" && entry.status !== "approved") continue;
    workedMinutes += Number.isFinite(Number(entry.payableMinutes))
      ? Number(entry.payableMinutes)
      : 0;
  }

  return { scheduledMinutes, workedMinutes };
}
