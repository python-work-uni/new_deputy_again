// Pure Phase 12 schedule cost helpers (no DB/React imports) shared by the
// manager schedule API and the schedule client.

import { addDays } from "./rostering";

export const SCHEDULE_COST_CURRENCY = "AUD" as const;

export interface ScheduleCostInputShift {
  date: string;
  durationMinutes: number;
  employeeId: number | null;
}

export interface ScheduleCosts {
  currency: typeof SCHEDULE_COST_CURRENCY;
  dailyCents: Record<string, number>;
  weeklyCents: number;
}

export function computeShiftCostCents(durationMinutes: number, hourlyRateCents: number): number {
  return Math.round((durationMinutes * hourlyRateCents) / 60);
}

export function computeScheduleCosts(input: {
  weekStart: string;
  shifts: ScheduleCostInputShift[];
  hourlyRatesByEmployeeId: Record<string | number, number>;
}): ScheduleCosts {
  const dailyCents: Record<string, number> = {};
  for (let offset = 0; offset < 7; offset += 1) {
    dailyCents[addDays(input.weekStart, offset)] = 0;
  }
  for (const shift of input.shifts) {
    if (shift.employeeId === null || shift.employeeId === undefined) continue;
    if (!Object.prototype.hasOwnProperty.call(dailyCents, shift.date)) continue;
    const rateRaw =
      input.hourlyRatesByEmployeeId[shift.employeeId] ??
      input.hourlyRatesByEmployeeId[String(shift.employeeId)] ??
      0;
    const rate = Number(rateRaw);
    if (!Number.isFinite(rate)) continue;
    dailyCents[shift.date] += computeShiftCostCents(Number(shift.durationMinutes) || 0, rate);
  }
  let weeklyCents = 0;
  for (const date of Object.keys(dailyCents)) {
    weeklyCents += dailyCents[date];
  }
  return {
    currency: SCHEDULE_COST_CURRENCY,
    dailyCents,
    weeklyCents,
  };
}

export function formatAudCents(cents: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
