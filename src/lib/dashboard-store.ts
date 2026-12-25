import { getDb } from "./db";
import { getBusinessSettings } from "./store";
import {
  calculateEmployeeWeekSummary,
  calculateManagerShiftMetrics,
  getDashboardDateBounds,
  type ManagerShiftMetricRow,
} from "./dashboard";
import { utcToLocal } from "./rostering";

type Row = Record<string, unknown>;

export interface ManagerDashboardPayload {
  role: "manager";
  today: string;
  weekStart: string;
  weekEnd: string;
  manager: {
    onShiftToday: number;
    scheduledToday: number;
    openShifts: number;
    pendingApprovals: {
      leave: number;
      offers: number;
      swaps: number;
      timesheets: number;
      total: number;
    };
    week: {
      scheduledMinutes: number;
      labourCostCents: number;
      publishedShiftCount: number;
    };
  };
}

export interface EmployeeDashboardPayload {
  role: "employee";
  today: string;
  weekStart: string;
  weekEnd: string;
  employee: {
    week: {
      scheduledMinutes: number;
      workedMinutes: number;
    };
    pendingActions: {
      timesheets: number;
      leave: number;
      offers: number;
      swaps: number;
      notifications: number;
      total: number;
    };
  };
}

export type DashboardPayload = ManagerDashboardPayload | EmployeeDashboardPayload;

async function count(sql: string, ...params: Array<string | number>): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare(sql)
    .bind(...params)
    .first<Row>();
  return Number(row?.count ?? 0);
}

async function loadShiftRows(): Promise<ManagerShiftMetricRow[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT s.id, s.employee_id, s.status, s.work_date, s.start_time, s.end_time,
              s.break_minutes, p.hourly_rate_cents
       FROM shifts s
       LEFT JOIN employee_profiles p ON p.user_id = s.employee_id
       ORDER BY s.id ASC`,
    )
    .all<Row>();
  return rows.map((row) => ({
    id: Number(row.id),
    employeeId:
      row.employee_id === null || row.employee_id === undefined
        ? null
        : Number(row.employee_id),
    status: String(row.status) === "published" ? "published" : "draft",
    workDate: String(row.work_date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    breakMinutes: Number(row.break_minutes ?? 0),
    hourlyRateCents:
      row.hourly_rate_cents === null || row.hourly_rate_cents === undefined
        ? null
        : Number(row.hourly_rate_cents),
  }));
}

export async function getDashboardForUser(user: {
  id: number;
  role: "manager" | "employee";
}): Promise<DashboardPayload> {
  const settings = await getBusinessSettings();
  const timezone = settings.timezone || "Australia/Sydney";
  const now = new Date().toISOString();
  const today = utcToLocal(now, timezone).date;
  const bounds = getDashboardDateBounds(today, settings.weekStart || "monday");
  const nowTime = utcToLocal(now, timezone).time;
  const shifts = await loadShiftRows();

  if (user.role === "manager") {
    const metrics = calculateManagerShiftMetrics({
      shifts,
      today: bounds.today,
      nowTime,
      weekStart: bounds.weekStart,
    });
    const leave = await count("SELECT COUNT(*) AS count FROM leave_requests WHERE status = 'pending'");
    const offers = await count("SELECT COUNT(*) AS count FROM shift_offers WHERE status = 'accepted'");
    const swaps = await count("SELECT COUNT(*) AS count FROM shift_swaps WHERE status = 'accepted'");
    const timesheets = await count(
      "SELECT COUNT(*) AS count FROM timesheet_entries WHERE status = 'pending'",
    );
    return {
      role: "manager",
      today: bounds.today,
      weekStart: bounds.weekStart,
      weekEnd: bounds.weekEnd,
      manager: {
        onShiftToday: metrics.onShiftToday,
        scheduledToday: metrics.scheduledToday,
        openShifts: metrics.openShifts,
        pendingApprovals: {
          leave,
          offers,
          swaps,
          timesheets,
          total: leave + offers + swaps + timesheets,
        },
        week: metrics.week,
      },
    };
  }

  const db = await getDb();
  const entryRows = await db
    .prepare(
      `SELECT id, employee_id, work_date, payable_minutes, status
       FROM timesheet_entries
       WHERE employee_id = ?`,
    )
    .bind(user.id)
    .all<Row>();
  const entries = entryRows.map((row) => ({
    id: Number(row.id),
    employeeId: Number(row.employee_id),
    workDate: String(row.work_date ?? ""),
    payableMinutes: Number(row.payable_minutes ?? 0),
    status: String(row.status) as "pending" | "approved" | "rejected",
  }));
  const week = calculateEmployeeWeekSummary({
    employeeId: user.id,
    weekStart: bounds.weekStart,
    shifts,
    entries,
  });
  const timesheets = await count(
    "SELECT COUNT(*) AS count FROM timesheet_entries WHERE employee_id = ? AND status = 'pending'",
    user.id,
  );
  const leave = await count(
    "SELECT COUNT(*) AS count FROM leave_requests WHERE employee_id = ? AND status = 'pending'",
    user.id,
  );
  const offers = await count(
    `SELECT COUNT(*) AS count FROM shift_offers
     WHERE (original_employee_id = ? OR target_employee_id = ?)
       AND status IN ('pending', 'accepted')`,
    user.id,
    user.id,
  );
  const swaps = await count(
    `SELECT COUNT(*) AS count FROM shift_swaps
     WHERE (requester_id = ? OR target_employee_id = ?)
       AND status IN ('pending', 'accepted')`,
    user.id,
    user.id,
  );
  const notifications = await count(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL",
    user.id,
  );
  return {
    role: "employee",
    today: bounds.today,
    weekStart: bounds.weekStart,
    weekEnd: bounds.weekEnd,
    employee: {
      week,
      pendingActions: {
        timesheets,
        leave,
        offers,
        swaps,
        notifications,
        total: timesheets + leave + offers + swaps + notifications,
      },
    },
  };
}
