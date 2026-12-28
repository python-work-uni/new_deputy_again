// Pure Phase 13 assigned-hours helpers (no DB/React imports) shared by the
// desktop manager schedule employee strip.

import { addDays } from "./rostering";

export interface AssignedHoursShift {
  employeeId?: number | string | null;
  date?: string | null;
  durationMinutes?: number | null;
  locationId?: number | string | null;
  status?: string | null;
  type?: string | null;
  unavailable?: boolean;
  isOpen?: boolean;
}

export interface ComputeAssignedPaidMinutesInput {
  weekStart: string;
  shifts: readonly AssignedHoursShift[];
  locationId?: number | string | null;
  q?: string;
}

/**
 * Sum paid minutes per assigned employee for the viewed Monday-Sunday week.
 * Only assigned draft/published shifts with finite positive durationMinutes
 * count; open/unassigned, leave/unavailable and other-week entries are excluded.
 * The optional locationId scopes the totals (null/undefined = All locations).
 */
export function computeAssignedPaidMinutes(
  input: ComputeAssignedPaidMinutesInput,
): Record<string, number> {
  const { weekStart, shifts } = input;
  const weekEnd = addDays(weekStart, 6);
  const locationFilter =
    input.locationId === null || input.locationId === undefined ? null : String(input.locationId);
  const totals: Record<string, number> = {};

  for (const shift of shifts) {
    if (!shift || typeof shift !== "object") continue;
    if (shift.employeeId === null || shift.employeeId === undefined) continue;
    if (shift.type === "leave" || shift.unavailable === true || shift.isOpen === true) continue;
    if (shift.status !== "draft" && shift.status !== "published") continue;
    if (typeof shift.date !== "string") continue;
    if (shift.date < weekStart || shift.date > weekEnd) continue;
    if (locationFilter !== null) {
      if (shift.locationId === null || shift.locationId === undefined) continue;
      if (String(shift.locationId) !== locationFilter) continue;
    }
    const rawDuration = shift.durationMinutes;
    if (typeof rawDuration !== "number" || !Number.isFinite(rawDuration) || rawDuration <= 0) {
      continue;
    }
    const key = String(shift.employeeId);
    totals[key] = (totals[key] ?? 0) + rawDuration;
  }

  return totals;
}

/** Format total paid minutes as hours rounded half-up to the nearest 0.01. */
export function formatAssignedHours(minutes: number): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) {
    return "0.00 hrs";
  }
  const hundredths = Math.round((minutes * 100) / 60);
  return `${(hundredths / 100).toFixed(2)} hrs`;
}
