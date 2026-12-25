import { getDb } from "./db";
import { ApiError } from "./errors";
import { notificationStatement } from "./notifications-store";
import { leaveDaysInclusive } from "./rostering";
import type {
  LeaveRequestRecord,
  LeaveStatus,
  LeaveType,
} from "./rostering-types";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

const LEAVE_SELECT = `
  SELECT lr.id, lr.employee_id, lr.type, lr.start_date, lr.end_date, lr.reason, lr.status,
         lr.manager_note, lr.decided_by, lr.decided_at, lr.created_at, lr.updated_at,
         p.first_name, p.last_name
  FROM leave_requests lr
  JOIN employee_profiles p ON p.user_id = lr.employee_id
`;

function mapLeaveRow(row: Row): LeaveRequestRecord {
  const startDate = String(row.start_date);
  const endDate = String(row.end_date);
  return {
    id: Number(row.id),
    employeeId: Number(row.employee_id),
    employeeName: `${String(row.first_name ?? "").trim()} ${String(row.last_name ?? "").trim()}`.trim(),
    type: String(row.type) as LeaveType,
    startDate,
    endDate,
    days: leaveDaysInclusive(startDate, endDate),
    reason: String(row.reason),
    status: String(row.status) as LeaveStatus,
    managerNote:
      row.manager_note === null || row.manager_note === undefined ? null : String(row.manager_note),
    decidedBy:
      row.decided_by === null || row.decided_by === undefined ? null : Number(row.decided_by),
    decidedAt:
      row.decided_at === null || row.decided_at === undefined ? null : String(row.decided_at),
    createdAt: String(row.created_at),
  };
}

export interface LeaveBalances {
  annualLeaveDays: number;
  sickLeaveDays: number;
}

export async function getLeaveBalances(employeeId: number): Promise<LeaveBalances> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT annual_leave_days, sick_leave_days FROM employee_profiles WHERE user_id = ?")
    .bind(employeeId)
    .first<Row>();
  if (!row) throw new ApiError(404, "Employee not found");
  return {
    annualLeaveDays: Number(row.annual_leave_days),
    sickLeaveDays: Number(row.sick_leave_days),
  };
}

export async function listLeaveRequests(input: {
  employeeId?: number;
  status?: LeaveStatus;
}): Promise<LeaveRequestRecord[]> {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  if (input.employeeId !== undefined) {
    clauses.push("lr.employee_id = ?");
    params.push(input.employeeId);
  }
  if (input.status !== undefined) {
    clauses.push("lr.status = ?");
    params.push(input.status);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const db = await getDb();
  const rows = await db
    .prepare(`${LEAVE_SELECT} ${where} ORDER BY lr.created_at DESC, lr.id DESC`)
    .bind(...params)
    .all<Row>();
  return rows.map(mapLeaveRow);
}

export async function getLeaveById(id: number): Promise<LeaveRequestRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${LEAVE_SELECT} WHERE lr.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? mapLeaveRow(row) : null;
}

export async function hasEmployeeProfile(employeeId: number): Promise<boolean> {
  const db = await getDb();
  return Boolean(
    await db
      .prepare("SELECT user_id FROM employee_profiles WHERE user_id = ?")
      .bind(employeeId)
      .first(),
  );
}

async function findOverlappingLeave(
  employeeId: number,
  startDate: string,
  endDate: string,
  excludeId?: number,
): Promise<Row | null> {
  const params: Array<string | number> = [employeeId, endDate, startDate];
  let clause = "employee_id = ? AND status IN ('pending', 'approved') AND start_date <= ? AND end_date >= ?";
  if (excludeId !== undefined) {
    clause += " AND id != ?";
    params.push(excludeId);
  }
  const db = await getDb();
  const row = await db
    .prepare(`SELECT id, status FROM leave_requests WHERE ${clause} LIMIT 1`)
    .bind(...params)
    .first<Row>();
  return row ?? null;
}

export async function createLeaveRequest(input: {
  employeeId: number;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}): Promise<{ request: LeaveRequestRecord; balances: LeaveBalances }> {
  const overlapping = await findOverlappingLeave(input.employeeId, input.startDate, input.endDate);
  if (overlapping) {
    throw new ApiError(409, "Leave request overlaps an existing pending or approved request");
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .prepare(
      `INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status,
                                   manager_note, decided_by, decided_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL, ?, ?)`,
    )
    .bind(input.employeeId, input.type, input.startDate, input.endDate, input.reason, now, now)
    .run();
  const request = (await getLeaveById(Number(result.lastInsertRowid)))!;
  return { request, balances: await getLeaveBalances(input.employeeId) };
}

export async function approveLeaveRequest(
  leaveId: number,
  managerId: number,
  note: string | null,
): Promise<{ request: LeaveRequestRecord; balances: LeaveBalances }> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, employee_id, type, start_date, end_date, status FROM leave_requests WHERE id = ?",
    )
    .bind(leaveId)
    .first<Row>();
  if (!row) throw new ApiError(404, "Leave request not found");
  if (String(row.status) !== "pending") {
    throw new ApiError(409, "Only pending leave requests can be approved");
  }
  const employeeId = Number(row.employee_id);
  const startDate = String(row.start_date);
  const endDate = String(row.end_date);
  const type = String(row.type) as LeaveType;
  const overlapping = await findOverlappingLeave(employeeId, startDate, endDate, leaveId);
  if (overlapping) {
    throw new ApiError(409, "Leave request overlaps another pending or approved request");
  }
  const days = leaveDaysInclusive(startDate, endDate);
  const balances = await getLeaveBalances(employeeId);
  if (type === "annual" && balances.annualLeaveDays < days) {
    throw new ApiError(409, "Insufficient annual leave balance for this request");
  }
  if (type === "sick" && balances.sickLeaveDays < days) {
    throw new ApiError(409, "Insufficient sick leave balance for this request");
  }
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `UPDATE leave_requests
         SET status = 'approved', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(note, managerId, now, now, leaveId),
  ];
  if (type === "annual") {
    statements.push(
      db
        .prepare(
          "UPDATE employee_profiles SET annual_leave_days = annual_leave_days - ? WHERE user_id = ?",
        )
        .bind(days, employeeId),
    );
  } else if (type === "sick") {
    statements.push(
      db
        .prepare(
          "UPDATE employee_profiles SET sick_leave_days = sick_leave_days - ? WHERE user_id = ?",
        )
        .bind(days, employeeId),
    );
  }
  statements.push(
    notificationStatement(db, {
      userId: employeeId,
      type: "leave_approved",
      title: "Leave approved",
      body: `${type === "sick" ? "Sick/Personal" : type === "annual" ? "Annual" : "Unpaid"} leave from ${startDate} to ${endDate} was approved.`,
      entityType: "leave",
      entityId: leaveId,
    }),
  );
  await db.batch(statements);
  return {
    request: (await getLeaveById(leaveId))!,
    balances: await getLeaveBalances(employeeId),
  };
}

export async function declineLeaveRequest(
  leaveId: number,
  managerId: number,
  note: string | null,
): Promise<{ request: LeaveRequestRecord; balances: LeaveBalances }> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, employee_id, type, start_date, end_date, status FROM leave_requests WHERE id = ?")
    .bind(leaveId)
    .first<Row>();
  if (!row) throw new ApiError(404, "Leave request not found");
  if (String(row.status) !== "pending") {
    throw new ApiError(409, "Only pending leave requests can be declined");
  }
  const employeeId = Number(row.employee_id);
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE leave_requests
         SET status = 'declined', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(note, managerId, now, now, leaveId),
    notificationStatement(db, {
      userId: employeeId,
      type: "leave_declined",
      title: "Leave declined",
      body: `Your leave request from ${String(row.start_date)} to ${String(row.end_date)} was declined.`,
      entityType: "leave",
      entityId: leaveId,
    }),
  ]);
  return {
    request: (await getLeaveById(leaveId))!,
    balances: await getLeaveBalances(employeeId),
  };
}

export async function cancelLeaveRequest(
  leaveId: number,
  userId: number,
): Promise<{ request: LeaveRequestRecord; balances: LeaveBalances }> {
  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, employee_id, type, start_date, end_date, status FROM leave_requests WHERE id = ?",
    )
    .bind(leaveId)
    .first<Row>();
  if (!row) throw new ApiError(404, "Leave request not found");
  if (Number(row.employee_id) !== userId) {
    throw new ApiError(403, "You can only cancel your own leave requests");
  }
  const status = String(row.status);
  if (status !== "pending" && status !== "approved") {
    throw new ApiError(409, "Only pending or approved leave requests can be cancelled");
  }
  const employeeId = Number(row.employee_id);
  const type = String(row.type) as LeaveType;
  const days = leaveDaysInclusive(String(row.start_date), String(row.end_date));
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare("UPDATE leave_requests SET status = 'cancelled', updated_at = ? WHERE id = ?")
      .bind(now, leaveId),
  ];
  if (status === "approved") {
    if (type === "annual") {
      statements.push(
        db
          .prepare(
            "UPDATE employee_profiles SET annual_leave_days = annual_leave_days + ? WHERE user_id = ?",
          )
          .bind(days, employeeId),
      );
    } else if (type === "sick") {
      statements.push(
        db
          .prepare(
            "UPDATE employee_profiles SET sick_leave_days = sick_leave_days + ? WHERE user_id = ?",
          )
          .bind(days, employeeId),
      );
    }
  }
  await db.batch(statements);
  return {
    request: (await getLeaveById(leaveId))!,
    balances: await getLeaveBalances(employeeId),
  };
}
