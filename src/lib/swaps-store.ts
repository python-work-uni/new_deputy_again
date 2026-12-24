import type { SQLOutputValue } from "node:sqlite";
import { getDb, withTransaction } from "./db";
import { ApiError } from "./errors";
import { createNotification } from "./notifications-store";
import { computeShiftWarnings } from "./availability-store";
import { assertNoHardConflicts, getShiftById } from "./schedule-store";
import type { ShiftRecord, ShiftWarning, SwapRecord, SwapStatus } from "./rostering-types";

type Row = Record<string, SQLOutputValue>;

const SWAP_SELECT = `
  SELECT sw.*,
         rp.first_name AS requester_first, rp.last_name AS requester_last,
         tp.first_name AS target_first, tp.last_name AS target_last
  FROM shift_swaps sw
  LEFT JOIN employee_profiles rp ON rp.user_id = sw.requester_id
  LEFT JOIN employee_profiles tp ON tp.user_id = sw.target_employee_id
`;

function fullName(first: unknown, last: unknown): string {
  return `${String(first ?? "").trim()} ${String(last ?? "").trim()}`.trim();
}

function mapSwapRow(row: Row, viewer?: { id: number; role: string }): SwapRecord {
  const status = String(row.status) as SwapStatus;
  const requesterId = Number(row.requester_id);
  const targetEmployeeId = Number(row.target_employee_id);
  const swap: SwapRecord = {
    id: Number(row.id),
    requesterShiftId: Number(row.requester_shift_id),
    targetShiftId: Number(row.target_shift_id),
    requesterId,
    requesterName: fullName(row.requester_first, row.requester_last) || `Employee ${requesterId}`,
    targetEmployeeId,
    targetEmployeeName:
      fullName(row.target_first, row.target_last) || `Employee ${targetEmployeeId}`,
    note: String(row.note ?? ""),
    status,
    acceptedAt:
      row.accepted_at === null || row.accepted_at === undefined ? null : String(row.accepted_at),
    managerNote:
      row.manager_note === null || row.manager_note === undefined ? null : String(row.manager_note),
    decidedBy:
      row.decided_by === null || row.decided_by === undefined ? null : Number(row.decided_by),
    decidedAt:
      row.decided_at === null || row.decided_at === undefined ? null : String(row.decided_at),
    createdAt: String(row.created_at),
  };
  const requesterShift = getShiftById(swap.requesterShiftId);
  const targetShift = getShiftById(swap.targetShiftId);
  const bothPublished =
    requesterShift?.status === "published" && targetShift?.status === "published";
  const maskDraftShifts = viewer !== undefined && viewer.role !== "manager";
  if (requesterShift && (!maskDraftShifts || requesterShift.status === "published")) {
    swap.requesterShift = requesterShift;
  }
  if (targetShift && (!maskDraftShifts || targetShift.status === "published")) {
    swap.targetShift = targetShift;
  }
  if (viewer) {
    if (viewer.role === "employee") {
      swap.canAccept = viewer.id === targetEmployeeId && status === "pending" && bothPublished;
      swap.canWithdraw =
        viewer.id === requesterId && (status === "pending" || status === "accepted");
    } else {
      swap.canAccept = false;
      swap.canWithdraw = false;
    }
  }
  return swap;
}

function getRawSwap(id: number): Row | undefined {
  return getDb().prepare(`${SWAP_SELECT} WHERE sw.id = ?`).get(id) as Row | undefined;
}

function getSwapForViewer(id: number, viewer: { id: number; role: string }): SwapRecord {
  const row = getRawSwap(id);
  if (!row) throw new ApiError(404, "Swap request not found");
  return mapSwapRow(row, viewer);
}

function userActive(userId: number): boolean {
  const row = getDb().prepare("SELECT active FROM users WHERE id = ?").get(userId) as Row | undefined;
  return Boolean(row && Number(row.active) === 1);
}

export function listSwaps(
  user: { id: number; role: string },
  filters: { status?: SwapStatus } = {},
): SwapRecord[] {
  const db = getDb();
  const params: Array<string | number> = [];
  let where = "WHERE 1 = 1";
  if (user.role !== "manager") {
    where += " AND (sw.requester_id = ? OR sw.target_employee_id = ?)";
    params.push(user.id, user.id);
  }
  if (filters.status !== undefined) {
    where += " AND sw.status = ?";
    params.push(filters.status);
  }
  const rows = db
    .prepare(`${SWAP_SELECT} ${where} ORDER BY sw.created_at DESC, sw.id DESC`)
    .all(...params) as Row[];
  return rows.map((row) => mapSwapRow(row, user));
}

export function createSwap(
  user: { id: number; role: string },
  input: { requesterShiftId: number; targetShiftId: number; note: string },
): { swap: SwapRecord } {
  if (input.requesterShiftId === input.targetShiftId) {
    throw new ApiError(400, "Cannot swap a shift with itself");
  }
  const db = getDb();
  const requesterShift = db
    .prepare(
      "SELECT id, employee_id, status, work_date, start_time, end_time FROM shifts WHERE id = ?",
    )
    .get(input.requesterShiftId) as Row | undefined;
  const targetShift = db
    .prepare(
      "SELECT id, employee_id, status, work_date, start_time, end_time FROM shifts WHERE id = ?",
    )
    .get(input.targetShiftId) as Row | undefined;
  if (!requesterShift || !targetShift) throw new ApiError(404, "Shift not found");
  if (Number(requesterShift.employee_id ?? -1) !== user.id) {
    throw new ApiError(403, "You can only request a swap for your own shift");
  }
  if (String(requesterShift.status) !== "published") {
    throw new ApiError(409, "Your shift must be published to request a swap");
  }
  if (String(targetShift.status) !== "published") {
    throw new ApiError(409, "Target shift must be published");
  }
  const targetEmployeeId =
    targetShift.employee_id === null || targetShift.employee_id === undefined
      ? null
      : Number(targetShift.employee_id);
  if (targetEmployeeId === null) {
    throw new ApiError(409, "Target shift is not assigned to another employee");
  }
  if (targetEmployeeId === user.id) {
    throw new ApiError(400, "Target shift must belong to another employee");
  }
  if (!userActive(targetEmployeeId)) {
    throw new ApiError(409, "Target employee is not active");
  }
  if (!userActive(user.id)) {
    throw new ApiError(409, "Your account is not active");
  }
  const activeSwap = db
    .prepare(
      `SELECT id FROM shift_swaps
       WHERE status IN ('pending', 'accepted')
         AND (requester_shift_id IN (?, ?) OR target_shift_id IN (?, ?))
       LIMIT 1`,
    )
    .get(
      input.requesterShiftId,
      input.targetShiftId,
      input.requesterShiftId,
      input.targetShiftId,
    );
  if (activeSwap) {
    throw new ApiError(409, "One of these shifts already has an active swap request");
  }
  const now = new Date().toISOString();
  const swapId = withTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO shift_swaps (requester_shift_id, target_shift_id, requester_id,
                                  target_employee_id, note, status, accepted_at, manager_note,
                                  decided_by, decided_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL, NULL, ?, ?)`,
      )
      .run(
        input.requesterShiftId,
        input.targetShiftId,
        user.id,
        targetEmployeeId,
        input.note,
        now,
        now,
      );
    const newId = Number(result.lastInsertRowid);
    createNotification({
      userId: targetEmployeeId,
      type: "swap_requested",
      title: "Swap request received",
      body: `A coworker has requested to swap shifts with you (${String(targetShift.work_date)} ${String(targetShift.start_time)}–${String(targetShift.end_time)}).`,
      entityType: "swap",
      entityId: newId,
    });
    return newId;
  });
  return { swap: getSwapForViewer(swapId, user) };
}

export function acceptSwap(
  swapId: number,
  user: { id: number; role: string },
): { swap: SwapRecord } {
  const db = getDb();
  const row = getRawSwap(swapId);
  if (!row) throw new ApiError(404, "Swap request not found");
  const targetEmployeeId = Number(row.target_employee_id);
  if (String(row.status) !== "pending") {
    if (user.id === targetEmployeeId) {
      throw new ApiError(409, "Only pending swap requests can be accepted");
    }
    throw new ApiError(403, "Only the target employee can accept this swap");
  }
  if (user.id !== targetEmployeeId) {
    throw new ApiError(403, "Only the target employee can accept this swap");
  }
  if (!userActive(user.id)) throw new ApiError(409, "Your account is not active");
  const requesterShift = db
    .prepare("SELECT id, status FROM shifts WHERE id = ?")
    .get(Number(row.requester_shift_id)) as Row | undefined;
  const targetShift = db
    .prepare("SELECT id, status FROM shifts WHERE id = ?")
    .get(Number(row.target_shift_id)) as Row | undefined;
  if (
    !requesterShift ||
    !targetShift ||
    String(requesterShift.status) !== "published" ||
    String(targetShift.status) !== "published"
  ) {
    throw new ApiError(409, "Both shifts must still be published to accept this swap");
  }
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare(
      "UPDATE shift_swaps SET status = 'accepted', accepted_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'",
    ).run(now, now, swapId);
    createNotification({
      userId: Number(row.requester_id),
      type: "swap_accepted",
      title: "Swap request accepted",
      body: "Your shift swap request was accepted and is awaiting manager approval.",
      entityType: "swap",
      entityId: swapId,
    });
  });
  return { swap: getSwapForViewer(swapId, user) };
}

export function declineSwap(
  swapId: number,
  actor: { id: number; role: string },
  note: string | null,
): { swap: SwapRecord } {
  const db = getDb();
  const row = getRawSwap(swapId);
  if (!row) throw new ApiError(404, "Swap request not found");
  const status = String(row.status);
  const targetEmployeeId = Number(row.target_employee_id);
  const requesterId = Number(row.requester_id);
  const now = new Date().toISOString();

  if (actor.role === "manager") {
    if (status !== "accepted") {
      throw new ApiError(409, "Only accepted swap requests can be declined by a manager");
    }
    withTransaction(db, () => {
      db.prepare(
        `UPDATE shift_swaps
         SET status = 'declined', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
         WHERE id = ?`,
      ).run(note, actor.id, now, now, swapId);
      for (const userId of [requesterId, targetEmployeeId]) {
        createNotification({
          userId,
          type: "swap_declined",
          title: "Shift swap declined",
          body: "A manager declined the shift swap request.",
          entityType: "swap",
          entityId: swapId,
        });
      }
    });
    return { swap: getSwapForViewer(swapId, actor) };
  }

  if (actor.id !== targetEmployeeId) {
    throw new ApiError(403, "Only the target employee can decline this swap request");
  }
  if (status !== "pending") {
    throw new ApiError(409, "Only pending swap requests can be declined");
  }
  withTransaction(db, () => {
    db.prepare("UPDATE shift_swaps SET status = 'declined', updated_at = ? WHERE id = ?").run(
      now,
      swapId,
    );
    createNotification({
      userId: requesterId,
      type: "swap_declined",
      title: "Shift swap declined",
      body: "Your shift swap request was declined by the target employee.",
      entityType: "swap",
      entityId: swapId,
    });
  });
  return { swap: getSwapForViewer(swapId, actor) };
}

export function withdrawSwap(
  swapId: number,
  user: { id: number; role: string },
): { swap: SwapRecord } {
  const db = getDb();
  const row = getRawSwap(swapId);
  if (!row) throw new ApiError(404, "Swap request not found");
  if (Number(row.requester_id) !== user.id) {
    throw new ApiError(403, "Only the requester can withdraw this swap request");
  }
  const status = String(row.status);
  if (status !== "pending" && status !== "accepted") {
    throw new ApiError(409, "Only pending or accepted swap requests can be withdrawn");
  }
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare(
      "UPDATE shift_swaps SET status = 'withdrawn', updated_at = ? WHERE id = ?",
    ).run(now, swapId);
    createNotification({
      userId: Number(row.target_employee_id),
      type: "swap_withdrawn",
      title: "Shift swap withdrawn",
      body: "A shift swap request involving your shift was withdrawn.",
      entityType: "swap",
      entityId: swapId,
    });
  });
  return { swap: getSwapForViewer(swapId, user) };
}

export function approveSwap(
  swapId: number,
  manager: { id: number; role: string },
  note: string | null,
): { swap: SwapRecord; shifts: ShiftRecord[]; warnings: ShiftWarning[] } {
  const db = getDb();
  const row = getRawSwap(swapId);
  if (!row) throw new ApiError(404, "Swap request not found");
  if (String(row.status) !== "accepted") {
    throw new ApiError(409, "Only accepted swap requests can be approved");
  }
  const requesterShiftId = Number(row.requester_shift_id);
  const targetShiftId = Number(row.target_shift_id);
  const requesterId = Number(row.requester_id);
  const targetEmployeeId = Number(row.target_employee_id);
  const requesterShift = db
    .prepare(
      "SELECT id, employee_id, status, work_date, start_time, end_time FROM shifts WHERE id = ?",
    )
    .get(requesterShiftId) as Row | undefined;
  const targetShift = db
    .prepare(
      "SELECT id, employee_id, status, work_date, start_time, end_time FROM shifts WHERE id = ?",
    )
    .get(targetShiftId) as Row | undefined;
  if (!requesterShift || !targetShift) throw new ApiError(409, "Swap shifts no longer exist");
  if (String(requesterShift.status) !== "published" || String(targetShift.status) !== "published") {
    throw new ApiError(409, "Both shifts must still be published");
  }
  if (Number(requesterShift.employee_id ?? -1) !== requesterId) {
    throw new ApiError(409, "Requester shift ownership has changed");
  }
  if (Number(targetShift.employee_id ?? -1) !== targetEmployeeId) {
    throw new ApiError(409, "Target shift ownership has changed");
  }
  if (!userActive(requesterId) || !userActive(targetEmployeeId)) {
    throw new ApiError(409, "Both employees must be active");
  }
  const requesterDate = String(requesterShift.work_date);
  const requesterStart = String(requesterShift.start_time);
  const requesterEnd = String(requesterShift.end_time);
  const targetDate = String(targetShift.work_date);
  const targetStart = String(targetShift.start_time);
  const targetEnd = String(targetShift.end_time);
  const exclude = [requesterShiftId, targetShiftId];
  assertNoHardConflicts({
    employeeId: targetEmployeeId,
    date: requesterDate,
    startTime: requesterStart,
    endTime: requesterEnd,
    excludeShiftIds: exclude,
    label: "Swap conflict",
  });
  assertNoHardConflicts({
    employeeId: requesterId,
    date: targetDate,
    startTime: targetStart,
    endTime: targetEnd,
    excludeShiftIds: exclude,
    label: "Swap conflict",
  });
  const warnings: ShiftWarning[] = [
    ...computeShiftWarnings({
      employeeId: targetEmployeeId,
      date: requesterDate,
      startTime: requesterStart,
      endTime: requesterEnd,
    }),
    ...computeShiftWarnings({
      employeeId: requesterId,
      date: targetDate,
      startTime: targetStart,
      endTime: targetEnd,
    }),
  ];
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare("UPDATE shifts SET employee_id = ?, updated_at = ? WHERE id = ?").run(
      targetEmployeeId,
      now,
      requesterShiftId,
    );
    db.prepare("UPDATE shifts SET employee_id = ?, updated_at = ? WHERE id = ?").run(
      requesterId,
      now,
      targetShiftId,
    );
    db.prepare(
      `UPDATE shift_swaps
       SET status = 'approved', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(note, manager.id, now, now, swapId);
    for (const userId of [requesterId, targetEmployeeId]) {
      createNotification({
        userId,
        type: "swap_approved",
        title: "Shift swap approved",
        body: `The shift swap between ${requesterDate} and ${targetDate} was approved.`,
        entityType: "swap",
        entityId: swapId,
      });
    }
  });
  const updatedRequesterShift = getShiftById(requesterShiftId)!;
  const updatedTargetShift = getShiftById(targetShiftId)!;
  return {
    swap: getSwapForViewer(swapId, manager),
    shifts: [updatedRequesterShift, updatedTargetShift],
    warnings,
  };
}
