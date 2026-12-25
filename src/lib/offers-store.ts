import { getDb } from "./db";
import { ApiError } from "./errors";
import { getStaffById } from "./store";
import { notificationStatement } from "./notifications-store";
import { computeShiftWarnings } from "./availability-store";
import {
  assertNoHardConflicts,
  assertTiming,
  getShiftById,
  type ShiftWriteInput,
} from "./schedule-store";
import type { OfferRecord, OfferStatus, ShiftRecord, ShiftWarning } from "./rostering-types";
import type { SqlStatement } from "./sql";

type Row = Record<string, unknown>;

interface Viewer {
  id: number;
  role: string;
  active: boolean;
  primaryLocationId: number | null;
}

const OFFER_SELECT = `
  SELECT o.*,
         op.first_name AS original_first, op.last_name AS original_last,
         tp.first_name AS target_first, tp.last_name AS target_last,
         tp.primary_location_id AS target_primary_location,
         ap.first_name AS accepted_first, ap.last_name AS accepted_last
  FROM shift_offers o
  LEFT JOIN employee_profiles op ON op.user_id = o.original_employee_id
  LEFT JOIN employee_profiles tp ON tp.user_id = o.target_employee_id
  LEFT JOIN employee_profiles ap ON ap.user_id = o.accepted_by
`;

function fullName(first: unknown, last: unknown): string {
  return `${String(first ?? "").trim()} ${String(last ?? "").trim()}`.trim();
}

async function getViewerPrimaryLocation(userId: number): Promise<number | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT primary_location_id FROM employee_profiles WHERE user_id = ?")
    .bind(userId)
    .first<Row>();
  return row ? Number(row.primary_location_id) : null;
}

async function mapOfferRow(
  row: Row,
  viewer?: Viewer,
  opts: { includeShift?: boolean } = {},
): Promise<OfferRecord> {
  const targetType = String(row.target_type) as OfferRecord["targetType"];
  const status = String(row.status) as OfferStatus;
  const originalEmployeeId = Number(row.original_employee_id);
  const targetEmployeeId =
    row.target_employee_id === null || row.target_employee_id === undefined
      ? null
      : Number(row.target_employee_id);
  const targetLocationId =
    row.target_location_id === null || row.target_location_id === undefined
      ? null
      : Number(row.target_location_id);
  const targetEmployeeName =
    targetEmployeeId === null
      ? null
      : targetEmployeeNameFromRow(row) || `Employee ${targetEmployeeId}`;
  const offer: OfferRecord = {
    id: Number(row.id),
    shiftId: Number(row.shift_id),
    originalEmployeeId,
    originalEmployeeName: fullName(row.original_first, row.original_last),
    targetType,
    targetEmployeeId,
    targetEmployeeName,
    targetLocationId,
    note: String(row.note ?? ""),
    status,
    acceptedBy:
      row.accepted_by === null || row.accepted_by === undefined ? null : Number(row.accepted_by),
    acceptedByName:
      row.accepted_by === null || row.accepted_by === undefined
        ? null
        : fullName(row.accepted_first, row.accepted_last) || `Employee ${row.accepted_by}`,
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
  const shift = opts.includeShift ? await getShiftById(Number(row.shift_id)) : null;
  const shiftPublished = shift?.status === "published";
  if (viewer) {
    let canAccept = false;
    if (
      status === "pending" &&
      shiftPublished &&
      viewer.role === "employee" &&
      viewer.active &&
      viewer.id !== originalEmployeeId
    ) {
      if (targetType === "employee") {
        canAccept = targetEmployeeId === viewer.id;
      } else if (targetType === "location") {
        canAccept =
          viewer.primaryLocationId !== null && viewer.primaryLocationId === targetLocationId;
      }
    }
    offer.canAccept = canAccept;
  }
  if (shift && (!viewer || viewer.role === "manager" || shift.status === "published")) {
    offer.shift = shift;
  }
  return offer;
}

function targetEmployeeNameFromRow(row: Row): string {
  return fullName(row.target_first, row.target_last);
}

async function getOfferViewer(user: { id: number; role: string }): Promise<Viewer> {
  const staff = await getStaffById(user.id);
  return {
    id: user.id,
    role: user.role,
    active: staff?.active ?? false,
    primaryLocationId: await getViewerPrimaryLocation(user.id),
  };
}

async function getRawOffer(id: number): Promise<Row | null> {
  const db = await getDb();
  return db
    .prepare(`${OFFER_SELECT} WHERE o.id = ?`)
    .bind(id)
    .first<Row>();
}

export async function listOffers(
  user: { id: number; role: string },
  filters: { status?: OfferStatus } = {},
): Promise<OfferRecord[]> {
  const viewer = await getOfferViewer(user);
  const db = await getDb();
  const params: Array<string | number> = [];
  let where = "";
  if (user.role === "manager") {
    where = "WHERE 1 = 1";
  } else {
    where = `WHERE (
      o.original_employee_id = ?
      OR (
        o.status = 'pending' AND (
          (o.target_type = 'employee' AND o.target_employee_id = ?)
          OR (o.target_type = 'location' AND o.target_location_id = ? AND o.original_employee_id != ?)
        )
      )
    )`;
    params.push(user.id, user.id, viewer.primaryLocationId ?? -1, user.id);
  }
  if (filters.status !== undefined) {
    where += " AND o.status = ?";
    params.push(filters.status);
  }
  const rows = await db
    .prepare(`${OFFER_SELECT} ${where} ORDER BY o.created_at DESC, o.id DESC`)
    .bind(...params)
    .all<Row>();
  const offers: OfferRecord[] = [];
  for (const row of rows) {
    offers.push(await mapOfferRow(row, viewer, { includeShift: true }));
  }
  return offers;
}

export async function createOffer(
  user: { id: number; role: string },
  input: {
    shiftId: number;
    targetType: "location" | "employee";
    targetEmployeeId?: number;
    note: string;
  },
): Promise<{ offer: OfferRecord }> {
  const db = await getDb();
  const shiftRow = await db
    .prepare("SELECT id, employee_id, location_id, status, work_date, start_time, end_time FROM shifts WHERE id = ?")
    .bind(input.shiftId)
    .first<Row>();
  if (!shiftRow) throw new ApiError(404, "Shift not found");
  if (Number(shiftRow.employee_id ?? -1) !== user.id) {
    throw new ApiError(403, "You can only offer your own shift");
  }
  if (String(shiftRow.status) !== "published") {
    throw new ApiError(409, "Only published shifts can be offered");
  }
  const offerer = await getStaffById(user.id);
  if (!offerer || !offerer.active) {
    throw new ApiError(409, "Your account is not active");
  }
  const locationId = Number(shiftRow.location_id);
  let targetEmployeeId: number | null = null;
  let targetLocationId: number | null = null;
  if (input.targetType === "employee") {
    if (input.targetEmployeeId === undefined) {
      throw new ApiError(400, "targetEmployeeId is required for a named coworker offer");
    }
    if (input.targetEmployeeId === user.id) {
      throw new ApiError(400, "You cannot offer a shift to yourself");
    }
    const target = await getStaffById(input.targetEmployeeId);
    if (!target) throw new ApiError(404, "Target employee not found");
    if (!target.active) throw new ApiError(409, "Target employee is inactive");
    targetEmployeeId = target.id;
  } else {
    targetLocationId = locationId;
  }

  const activeOffer = await db
    .prepare(
      "SELECT id FROM shift_offers WHERE shift_id = ? AND status IN ('pending', 'accepted') LIMIT 1",
    )
    .bind(input.shiftId)
    .first();
  if (activeOffer) {
    throw new ApiError(409, "This shift already has an active offer");
  }
  const now = new Date().toISOString();
  const offererName = `${offerer.firstName} ${offerer.lastName}`.trim();
  const shiftLabel = `${String(shiftRow.work_date)} ${String(shiftRow.start_time)}–${String(shiftRow.end_time)}`;
  const title = "Shift offer received";
  const body = `${offererName || "A coworker"} is offering their shift on ${shiftLabel} for coverage.`;
  const newOfferIdExpr =
    "(SELECT id FROM shift_offers WHERE shift_id = ? AND original_employee_id = ? AND created_at = ? ORDER BY id DESC LIMIT 1)";
  const statements: SqlStatement[] = [
    db
      .prepare(
        `INSERT INTO shift_offers (shift_id, original_employee_id, target_type, target_employee_id,
                                   target_location_id, note, status, accepted_by, accepted_at,
                                   manager_note, decided_by, decided_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, NULL, NULL, NULL, ?, ?)`,
      )
      .bind(
        input.shiftId,
        user.id,
        input.targetType,
        targetEmployeeId,
        targetLocationId,
        input.note,
        now,
        now,
      ),
  ];
  if (targetEmployeeId !== null) {
    statements.push(
      db
        .prepare(
          `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
           VALUES (?, 'offer_received', ?, ?, 'offer', ${newOfferIdExpr}, NULL, ?)`,
        )
        .bind(targetEmployeeId, title, body, input.shiftId, user.id, now, now),
    );
  } else {
    const recipients = await db
      .prepare(
        `SELECT u.id FROM users u
         JOIN employee_profiles p ON p.user_id = u.id
         WHERE u.active = 1 AND u.role = 'employee' AND p.primary_location_id = ? AND u.id != ?`,
      )
      .bind(locationId, user.id)
      .all<Row>();
    for (const recipient of recipients) {
      statements.push(
        db
          .prepare(
            `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, read_at, created_at)
             VALUES (?, 'offer_received', ?, ?, 'offer', ${newOfferIdExpr}, NULL, ?)`,
          )
          .bind(Number(recipient.id), title, body, input.shiftId, user.id, now, now),
      );
    }
  }
  await db.batch(statements);
  const created = await db
    .prepare(
      "SELECT id FROM shift_offers WHERE shift_id = ? AND original_employee_id = ? AND created_at = ? ORDER BY id DESC LIMIT 1",
    )
    .bind(input.shiftId, user.id, now)
    .first<{ id: number }>();
  return { offer: await getOfferForViewer(Number(created!.id), user) };
}

async function getOfferForViewer(id: number, user: { id: number; role: string }): Promise<OfferRecord> {
  const row = await getRawOffer(id);
  if (!row) throw new ApiError(404, "Offer not found");
  const viewer = await getOfferViewer(user);
  return mapOfferRow(row, viewer, { includeShift: true });
}

export async function acceptOffer(
  offerId: number,
  user: { id: number; role: string },
): Promise<{ offer: OfferRecord }> {
  const db = await getDb();
  const row = await getRawOffer(offerId);
  if (!row) throw new ApiError(404, "Offer not found");
  const viewer = await getOfferViewer(user);
  const originalEmployeeId = Number(row.original_employee_id);
  const targetType = String(row.target_type);
  const targetEmployeeId =
    row.target_employee_id === null || row.target_employee_id === undefined
      ? null
      : Number(row.target_employee_id);
  const targetLocationId =
    row.target_location_id === null || row.target_location_id === undefined
      ? null
      : Number(row.target_location_id);
  let eligible = false;
  if (viewer.role === "employee" && viewer.active && viewer.id !== originalEmployeeId) {
    if (targetType === "employee") {
      eligible = viewer.id === targetEmployeeId;
    } else if (targetType === "location") {
      eligible = viewer.primaryLocationId !== null && viewer.primaryLocationId === targetLocationId;
    }
  }
  if (!eligible) throw new ApiError(403, "You are not eligible to accept this offer");
  if (String(row.status) !== "pending") {
    throw new ApiError(409, "Only pending offers can be accepted");
  }
  const shift = await getShiftById(Number(row.shift_id));
  if (!shift || shift.status !== "published" || shift.employeeId !== originalEmployeeId) {
    throw new ApiError(409, "The shift is no longer available for this offer");
  }
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE shift_offers
         SET status = 'accepted', accepted_by = ?, accepted_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
      )
      .bind(user.id, now, now, offerId),
    notificationStatement(db, {
      userId: originalEmployeeId,
      type: "offer_accepted",
      title: "Shift offer accepted",
      body: `Someone accepted your offer for the shift on ${shift.date}.`,
      entityType: "offer",
      entityId: offerId,
    }),
  ]);
  return { offer: await getOfferForViewer(offerId, user) };
}

export async function withdrawOffer(
  offerId: number,
  user: { id: number; role: string },
): Promise<{ offer: OfferRecord }> {
  const db = await getDb();
  const row = await getRawOffer(offerId);
  if (!row) throw new ApiError(404, "Offer not found");
  if (Number(row.original_employee_id) !== user.id) {
    throw new ApiError(403, "Only the employee who offered the shift can withdraw it");
  }
  if (String(row.status) !== "pending") {
    throw new ApiError(409, "Only pending offers can be withdrawn");
  }
  await db.batch([
    db
      .prepare(
        "UPDATE shift_offers SET status = 'withdrawn', updated_at = ? WHERE id = ? AND status = 'pending'",
      )
      .bind(new Date().toISOString(), offerId),
  ]);
  return { offer: await getOfferForViewer(offerId, user) };
}

export async function approveOffer(
  offerId: number,
  manager: { id: number; role: string },
  note: string | null,
): Promise<{ offer: OfferRecord; shift: ShiftRecord; warnings: ShiftWarning[] }> {
  const db = await getDb();
  const row = await getRawOffer(offerId);
  if (!row) throw new ApiError(404, "Offer not found");
  if (String(row.status) !== "accepted") {
    throw new ApiError(409, "Only accepted offers can be approved");
  }
  const shiftRow = await db
    .prepare(
      "SELECT id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, status FROM shifts WHERE id = ?",
    )
    .bind(Number(row.shift_id))
    .first<Row>();
  if (!shiftRow) throw new ApiError(404, "Shift not found");
  const originalEmployeeId = Number(row.original_employee_id);
  if (String(shiftRow.status) !== "published") {
    throw new ApiError(409, "Shift must still be published");
  }
  if (Number(shiftRow.employee_id ?? -1) !== originalEmployeeId) {
    throw new ApiError(409, "Shift is no longer owned by the original employee");
  }
  if (row.accepted_by === null || row.accepted_by === undefined) {
    throw new ApiError(409, "Offer has not been accepted");
  }
  const newEmployeeId = Number(row.accepted_by);
  const employee = await getStaffById(newEmployeeId);
  if (!employee || !employee.active) {
    throw new ApiError(409, "The accepting employee is not active");
  }
  const date = String(shiftRow.work_date);
  const startTime = String(shiftRow.start_time);
  const endTime = String(shiftRow.end_time);
  const timing: ShiftWriteInput = {
    employeeId: newEmployeeId,
    locationId: Number(shiftRow.location_id),
    areaId: Number(shiftRow.area_id),
    date,
    startTime,
    endTime,
    breakMinutes: Number(shiftRow.break_minutes),
    notes: "",
    status: "published",
  };
  await assertTiming(timing);
  await assertNoHardConflicts({
    employeeId: newEmployeeId,
    date,
    startTime,
    endTime,
    excludeShiftIds: [Number(shiftRow.id)],
    label: "Offer conflict",
  });
  const warnings = await computeShiftWarnings({
    employeeId: newEmployeeId,
    date,
    startTime,
    endTime,
  });
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare("UPDATE shifts SET employee_id = ?, updated_at = ? WHERE id = ?")
      .bind(newEmployeeId, now, Number(shiftRow.id)),
    db
      .prepare(
        `UPDATE shift_offers
         SET status = 'approved', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(note, manager.id, now, now, offerId),
    notificationStatement(db, {
      userId: originalEmployeeId,
      type: "offer_approved",
      title: "Shift offer approved",
      body: `Your offer for the shift on ${date} was approved and reassigned.`,
      entityType: "offer",
      entityId: offerId,
    }),
    notificationStatement(db, {
      userId: newEmployeeId,
      type: "shift_assigned",
      title: "Shift assigned",
      body: `You have been assigned the shift on ${date} from ${startTime} to ${endTime}.`,
      entityType: "shift",
      entityId: Number(shiftRow.id),
    }),
  ]);
  const shift = (await getShiftById(Number(shiftRow.id)))!;
  return {
    offer: await getOfferForViewer(offerId, manager),
    shift,
    warnings,
  };
}

export async function declineOffer(
  offerId: number,
  manager: { id: number; role: string },
  note: string | null,
): Promise<{ offer: OfferRecord }> {
  const db = await getDb();
  const row = await getRawOffer(offerId);
  if (!row) throw new ApiError(404, "Offer not found");
  if (String(row.status) !== "accepted") {
    throw new ApiError(409, "Only accepted offers can be declined");
  }
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE shift_offers
         SET status = 'declined', manager_note = ?, decided_by = ?, decided_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(note, manager.id, now, now, offerId),
    notificationStatement(db, {
      userId: Number(row.original_employee_id),
      type: "offer_declined",
      title: "Shift offer declined",
      body: "Your shift cover offer was declined by a manager.",
      entityType: "offer",
      entityId: offerId,
    }),
  ]);
  return { offer: await getOfferForViewer(offerId, manager) };
}
