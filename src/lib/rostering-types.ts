import type { Weekday } from "./rostering";

export type ShiftStatus = "draft" | "published";
export type LeaveType = "annual" | "sick" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "declined" | "cancelled";
export type OpenShiftRequestStatus = "pending" | "approved" | "not_selected" | "withdrawn";
export type OfferStatus = "pending" | "accepted" | "withdrawn" | "approved" | "declined";
export type SwapStatus = "pending" | "accepted" | "declined" | "withdrawn" | "approved";

export interface ShiftWarning {
  code: "availability" | "unavailable_date";
  message: string;
}

export interface ShiftRecord {
  id: number;
  employeeId: number | null;
  employeeName: string | null;
  locationId: number;
  locationName: string;
  areaId: number;
  areaName: string;
  areaColour: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  notes: string;
  status: ShiftStatus;
  isOpen: boolean;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  warnings: ShiftWarning[];
  offerPending?: boolean;
  swapPending?: boolean;
  hasLinkedTimesheets?: boolean;
}

export interface LeaveRequestRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  managerNote: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface OfferRecord {
  id: number;
  shiftId: number;
  originalEmployeeId: number;
  originalEmployeeName: string;
  targetType: "location" | "employee";
  targetEmployeeId: number | null;
  targetEmployeeName: string | null;
  targetLocationId: number | null;
  note: string;
  status: OfferStatus;
  acceptedBy: number | null;
  acceptedByName: string | null;
  acceptedAt: string | null;
  managerNote: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
  createdAt: string;
  shift?: ShiftRecord;
  canAccept?: boolean;
}

export interface SwapRecord {
  id: number;
  requesterShiftId: number;
  targetShiftId: number;
  requesterId: number;
  requesterName: string;
  targetEmployeeId: number;
  targetEmployeeName: string;
  note: string;
  status: SwapStatus;
  acceptedAt: string | null;
  managerNote: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
  createdAt: string;
  requesterShift?: ShiftRecord;
  targetShift?: ShiftRecord;
  canAccept?: boolean;
  canWithdraw?: boolean;
}

export interface NotificationRecord {
  id: number;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: number | null;
  readAt: string | null;
  createdAt: string;
}

export interface AvailabilityWeeklyEntry {
  weekday: Weekday;
  available: boolean;
  startTime: string | null;
  endTime: string | null;
}

export interface DateBlockRecord {
  id: number;
  date: string;
}

export interface OpenShiftRequestRecord {
  id: number;
  shiftId: number;
  employeeId: number;
  employeeName?: string;
  status: OpenShiftRequestStatus;
  createdAt: string;
}

export interface ScheduleLeaveEntry {
  id: number;
  employeeId: number;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  status: LeaveStatus;
}

export interface UnavailableEntry {
  employeeId: number;
  date: string;
  source: "date_block" | "weekly_unavailable";
}

export interface CoworkerOption {
  id: number;
  name: string;
  firstName: string;
  lastName: string;
  primaryLocationId: number;
}
