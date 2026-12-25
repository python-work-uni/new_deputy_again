import type { TimesheetStatus } from "./timesheets";

export interface ClockBreakRecord {
  id: number;
  clockSessionId: number;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number;
  active: boolean;
}

export interface ClockSessionRecord {
  id: number;
  employeeId: number;
  shiftId: number | null;
  locationId: number;
  locationName: string;
  areaId: number;
  areaName: string;
  startedAt: string;
  endedAt: string | null;
  notes: string;
  active: boolean;
  elapsedMinutes: number;
  breakMinutes: number;
  payableMinutes: number;
  isOnBreak: boolean;
  activeBreak: ClockBreakRecord | null;
  breaks: ClockBreakRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface TimesheetEntryRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  shiftId: number | null;
  locationId: number | null;
  locationName: string | null;
  areaId: number | null;
  areaName: string | null;
  workDate: string;
  startedAt: string | null;
  endedAt: string | null;
  breakMinutes: number;
  payableMinutes: number;
  payableHours: number;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  scheduledBreakMinutes: number | null;
  scheduledPayableMinutes: number | null;
  varianceMinutes: number | null;
  varianceHours: number | null;
  isLate: boolean;
  lateMinutes: number;
  isEarly: boolean;
  earlyMinutes: number;
  status: TimesheetStatus;
  rejectionReason: string | null;
  notes: string;
  source: string;
  createdBy: number | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  approvedBy: number | null;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectedBy: number | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  editedBy: number | null;
  editedByName: string | null;
  editedAt: string | null;
  resubmittedAt: string | null;
  payRunId: number | null;
}

export interface TimesheetWeekGroup {
  weekStart: string;
  weekEnd: string;
  totalPayableMinutes: number;
  totalPayableHours: number;
  entryIds: number[];
  entries: TimesheetEntryRecord[];
}
