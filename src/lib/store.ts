import { getDb } from "./db";
import { ApiError } from "./errors";
import { hashPassword } from "./password";
import type { SqlStatement } from "./sql";
import type { EmploymentTypeValue, RoleValue, WeekStartValue } from "./validation";

export const DEFAULT_STAFF_PASSWORD = "Demo1234";

type Row = Record<string, unknown>;

export interface StaffRecord {
  id: number;
  email: string;
  role: RoleValue;
  active: boolean;
  firstName: string;
  lastName: string;
  preferredName: string;
  phone: string;
  employmentType: EmploymentTypeValue;
  startDate: string;
  primaryLocationId: number;
  areaId: number;
  hourlyRateCents: number;
  annualLeaveDays: number;
  sickLeaveDays: number;
  payCategoryId: number | null;
  payCategoryName: string | null;
}

export interface AuthUserRow {
  id: number;
  email: string;
  passwordHash: string;
  role: RoleValue;
  active: boolean;
}

export interface BusinessSettings {
  businessName: string;
  timezone: string;
  currency: string;
  weekStart: WeekStartValue;
}

export interface LocationRecord {
  id: number;
  name: string;
  address: string;
  state: string;
}

export interface AreaRecord {
  id: number;
  name: string;
  colour: string;
}

export interface AreaUsageRecord extends AreaRecord {
  staffCount: number;
  shiftCount: number;
  clockSessionCount: number;
  timesheetEntryCount: number;
}

export interface DeleteAreaResult {
  ok: true;
  deletedAreaId: number;
  replacementAreaId: number | null;
  moved: {
    staffCount: number;
    shiftCount: number;
    clockSessionCount: number;
    timesheetEntryCount: number;
  };
}

export interface StaffFilters {
  q?: string;
  locationId?: number;
  areaId?: number;
  status?: "active" | "inactive";
}

export interface StaffWriteInput {
  email: string;
  role: RoleValue;
  active: boolean;
  firstName: string;
  lastName: string;
  preferredName: string;
  phone: string;
  employmentType: EmploymentTypeValue;
  startDate: string;
  primaryLocationId: number;
  areaId: number;
  hourlyRateCents: number;
  annualLeaveDays: number;
  sickLeaveDays: number;
}

const STAFF_SELECT = `
  SELECT u.id, u.email, u.role, u.active,
         p.first_name, p.last_name, p.preferred_name, p.phone,
         p.employment_type, p.start_date, p.primary_location_id, p.area_id,
         p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days,
         p.pay_category_id, pc.name AS pay_category_name
  FROM users u
  JOIN employee_profiles p ON p.user_id = u.id
  LEFT JOIN pay_categories pc ON pc.id = p.pay_category_id
`;

function mapStaffRow(row: Row): StaffRecord {
  const payCategoryId =
    row.pay_category_id === null || row.pay_category_id === undefined
      ? null
      : Number(row.pay_category_id);
  const payCategoryName =
    row.pay_category_name === null || row.pay_category_name === undefined
      ? null
      : String(row.pay_category_name);
  return {
    id: Number(row.id),
    email: String(row.email),
    role: String(row.role) as RoleValue,
    active: Number(row.active) === 1,
    firstName: String(row.first_name),
    lastName: String(row.last_name),
    preferredName: String(row.preferred_name ?? ""),
    phone: String(row.phone ?? ""),
    employmentType: String(row.employment_type) as EmploymentTypeValue,
    startDate: String(row.start_date),
    primaryLocationId: Number(row.primary_location_id),
    areaId: Number(row.area_id),
    hourlyRateCents: Number(row.hourly_rate_cents),
    annualLeaveDays: Number(row.annual_leave_days),
    sickLeaveDays: Number(row.sick_leave_days),
    payCategoryId,
    payCategoryName,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listStaff(filters: StaffFilters = {}): Promise<StaffRecord[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.q && filters.q.trim().length > 0) {
    const pattern = `%${escapeLike(filters.q.trim().toLowerCase())}%`;
    clauses.push(
      `(lower(p.first_name) LIKE ? ESCAPE '\\' OR lower(p.last_name) LIKE ? ESCAPE '\\' OR lower(p.preferred_name) LIKE ? ESCAPE '\\' OR lower(u.email) LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern, pattern, pattern, pattern);
  }
  if (filters.locationId !== undefined) {
    clauses.push("p.primary_location_id = ?");
    params.push(filters.locationId);
  }
  if (filters.areaId !== undefined) {
    clauses.push("p.area_id = ?");
    params.push(filters.areaId);
  }
  if (filters.status === "active") {
    clauses.push("u.active = 1");
  } else if (filters.status === "inactive") {
    clauses.push("u.active = 0");
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await db
    .prepare(`${STAFF_SELECT} ${where} ORDER BY u.id ASC`)
    .bind(...params)
    .all<Row>();
  return rows.map(mapStaffRow);
}

export async function getStaffById(id: number): Promise<StaffRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare(`${STAFF_SELECT} WHERE u.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? mapStaffRow(row) : null;
}

export async function getAuthUserByEmail(email: string): Promise<AuthUserRow | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, email, password_hash, role, active FROM users WHERE lower(email) = lower(?)")
    .bind(email)
    .first<Row>();
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: String(row.role) as RoleValue,
    active: Number(row.active) === 1,
  };
}

export async function getAuthUserById(id: number): Promise<AuthUserRow | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, email, password_hash, role, active FROM users WHERE id = ?")
    .bind(id)
    .first<Row>();
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: String(row.role) as RoleValue,
    active: Number(row.active) === 1,
  };
}

export async function countOtherActiveManagers(excludeUserId: number): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'manager' AND active = 1 AND id != ?")
    .bind(excludeUserId)
    .first<Row>();
  return Number(row?.count ?? 0);
}

export async function emailBelongsToOtherUser(
  email: string,
  excludeUserId?: number,
): Promise<boolean> {
  const db = await getDb();
  const row =
    excludeUserId === undefined
      ? await db
          .prepare("SELECT id FROM users WHERE lower(email) = lower(?)")
          .bind(email)
          .first<Row>()
      : await db
          .prepare("SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?")
          .bind(email, excludeUserId)
          .first<Row>();
  return Boolean(row);
}

export async function locationExists(id: number): Promise<boolean> {
  const db = await getDb();
  return Boolean(
    await db.prepare("SELECT id FROM locations WHERE id = ?").bind(id).first(),
  );
}

export async function areaExists(id: number): Promise<boolean> {
  const db = await getDb();
  return Boolean(await db.prepare("SELECT id FROM areas WHERE id = ?").bind(id).first());
}

export async function createStaffRecord(input: StaffWriteInput): Promise<StaffRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(DEFAULT_STAFF_PASSWORD);
  await db.batch([
    db
      .prepare(
        `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(input.email, passwordHash, input.role, input.active ? 1 : 0, now, now),
    db
      .prepare(
        `INSERT INTO employee_profiles (
           user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
           primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
         ) VALUES (
           (SELECT id FROM users WHERE lower(email) = lower(?)),
           ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         )`,
      )
      .bind(
        input.email,
        input.firstName,
        input.lastName,
        input.preferredName,
        input.phone,
        input.employmentType,
        input.startDate,
        input.primaryLocationId,
        input.areaId,
        input.hourlyRateCents,
        input.annualLeaveDays,
        input.sickLeaveDays,
      ),
  ]);
  const created = await db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?)")
    .bind(input.email)
    .first<{ id: number }>();
  return (await getStaffById(Number(created!.id)))!;
}

export async function updateStaffRecord(id: number, input: StaffWriteInput): Promise<StaffRecord> {
  const db = await getDb();
  const categoryRow = await db
    .prepare(
      `SELECT p.pay_category_id, p.hourly_rate_cents, pc.normal_rate_cents
         FROM employee_profiles p
         LEFT JOIN pay_categories pc ON pc.id = p.pay_category_id
        WHERE p.user_id = ?`,
    )
    .bind(id)
    .first<Row>();
  let hourlyRateCents = input.hourlyRateCents;
  if (categoryRow && categoryRow.pay_category_id !== null && categoryRow.pay_category_id !== undefined) {
    const derivedNormalRate = Number(categoryRow.normal_rate_cents);
    if (
      input.hourlyRateCents !== undefined &&
      Number(input.hourlyRateCents) !== derivedNormalRate
    ) {
      throw new ApiError(
        409,
        "Hourly rate is controlled by the assigned pay category; edit the category or unassign the employee",
      );
    }
    hourlyRateCents = Number.isFinite(derivedNormalRate)
      ? derivedNormalRate
      : Number(categoryRow.hourly_rate_cents);
  }
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(`UPDATE users SET email = ?, role = ?, active = ?, updated_at = ? WHERE id = ?`)
      .bind(input.email, input.role, input.active ? 1 : 0, now, id),
    db
      .prepare(
        `UPDATE employee_profiles SET
           first_name = ?, last_name = ?, preferred_name = ?, phone = ?, employment_type = ?,
           start_date = ?, primary_location_id = ?, area_id = ?, hourly_rate_cents = ?,
           annual_leave_days = ?, sick_leave_days = ?
         WHERE user_id = ?`,
      )
      .bind(
        input.firstName,
        input.lastName,
        input.preferredName,
        input.phone,
        input.employmentType,
        input.startDate,
        input.primaryLocationId,
        input.areaId,
        hourlyRateCents,
        input.annualLeaveDays,
        input.sickLeaveDays,
        id,
      ),
  ];
  if (!input.active) {
    statements.push(
      db
        .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
        .bind(now, id),
    );
  }
  await db.batch(statements);
  return (await getStaffById(id))!;
}

export async function updateProfileFields(
  userId: number,
  preferredName: string,
  phone: string,
): Promise<StaffRecord> {
  const db = await getDb();
  await db
    .prepare("UPDATE employee_profiles SET preferred_name = ?, phone = ? WHERE user_id = ?")
    .bind(preferredName, phone, userId)
    .run();
  return (await getStaffById(userId))!;
}

export async function updatePasswordHash(userId: number, passwordHash: string): Promise<void> {
  const db = await getDb();
  await db
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .bind(passwordHash, new Date().toISOString(), userId)
    .run();
}

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT name, timezone, currency, week_start FROM business WHERE id = 1")
    .first<Row>();
  if (!row) {
    return {
      businessName: "Kestrel Pavilion",
      timezone: "Australia/Sydney",
      currency: "AUD",
      weekStart: "monday",
    };
  }
  return {
    businessName: String(row.name),
    timezone: String(row.timezone),
    currency: String(row.currency),
    weekStart: String(row.week_start).toLowerCase() as WeekStartValue,
  };
}

export async function updateBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings> {
  const db = await getDb();
  await db
    .prepare("UPDATE business SET name = ?, timezone = ?, currency = ?, week_start = ? WHERE id = 1")
    .bind(settings.businessName, settings.timezone, settings.currency, settings.weekStart)
    .run();
  return getBusinessSettings();
}

export async function listLocations(): Promise<LocationRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT id, name, address, state FROM locations ORDER BY id ASC")
    .all<Row>();
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    address: String(row.address ?? ""),
    state: String(row.state ?? ""),
  }));
}

export async function getLocationById(id: number): Promise<LocationRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, name, address, state FROM locations WHERE id = ?")
    .bind(id)
    .first<Row>();
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    address: String(row.address ?? ""),
    state: String(row.state ?? ""),
  };
}

export async function createLocation(input: {
  name: string;
  address: string;
  state: string;
}): Promise<LocationRecord> {
  const db = await getDb();
  const result = await db
    .prepare("INSERT INTO locations (name, address, state) VALUES (?, ?, ?)")
    .bind(input.name, input.address, input.state)
    .run();
  return (await getLocationById(Number(result.lastInsertRowid)))!;
}

export async function updateLocationRecord(
  id: number,
  input: { name: string; address: string; state: string },
): Promise<LocationRecord> {
  const db = await getDb();
  await db
    .prepare("UPDATE locations SET name = ?, address = ?, state = ? WHERE id = ?")
    .bind(input.name, input.address, input.state, id)
    .run();
  return (await getLocationById(id))!;
}

export async function deleteLocationRecord(
  id: number,
): Promise<"deleted" | "not_found" | "in_use"> {
  const db = await getDb();
  const exists = await db.prepare("SELECT id FROM locations WHERE id = ?").bind(id).first();
  if (!exists) return "not_found";
  const refs = await db
    .prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = ?")
    .bind(id)
    .first<Row>();
  if (Number(refs?.count ?? 0) > 0) return "in_use";
  await db.batch([db.prepare("DELETE FROM locations WHERE id = ?").bind(id)]);
  return "deleted";
}

export async function listAreas(): Promise<AreaRecord[]> {
  const db = await getDb();
  const rows = await db.prepare("SELECT id, name, colour FROM areas ORDER BY id ASC").all<Row>();
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    colour: String(row.colour),
  }));
}

export async function listAreasWithUsage(): Promise<AreaUsageRecord[]> {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT a.id, a.name, a.colour,
              (SELECT COUNT(*) FROM employee_profiles ep WHERE ep.area_id = a.id) AS staff_count,
              (SELECT COUNT(*) FROM shifts s WHERE s.area_id = a.id) AS shift_count,
              (SELECT COUNT(*) FROM clock_sessions cs WHERE cs.area_id = a.id) AS clock_session_count,
              (SELECT COUNT(*) FROM timesheet_entries te WHERE te.area_id = a.id) AS timesheet_entry_count
         FROM areas a
        ORDER BY a.id ASC`,
    )
    .all<Row>();
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    colour: String(row.colour),
    staffCount: Number(row.staff_count ?? 0),
    shiftCount: Number(row.shift_count ?? 0),
    clockSessionCount: Number(row.clock_session_count ?? 0),
    timesheetEntryCount: Number(row.timesheet_entry_count ?? 0),
  }));
}

export async function getAreaById(id: number): Promise<AreaRecord | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT id, name, colour FROM areas WHERE id = ?")
    .bind(id)
    .first<Row>();
  if (!row) return null;
  return { id: Number(row.id), name: String(row.name), colour: String(row.colour) };
}

function normalizeAreaInput(input: { name: string; colour: string }): { name: string; colour: string } {
  return { name: input.name.trim(), colour: input.colour.trim().toLowerCase() };
}

async function assertAreaNameAvailable(
  name: string,
  excludeId?: number,
): Promise<void> {
  const db = await getDb();
  const row =
    excludeId === undefined
      ? await db
          .prepare("SELECT id FROM areas WHERE lower(name) = lower(?) LIMIT 1")
          .bind(name)
          .first<Row>()
      : await db
          .prepare("SELECT id FROM areas WHERE lower(name) = lower(?) AND id != ? LIMIT 1")
          .bind(name, excludeId)
          .first<Row>();
  if (row) {
    throw new ApiError(409, "An area with this name already exists");
  }
}

export async function createArea(input: { name: string; colour: string }): Promise<AreaRecord> {
  const db = await getDb();
  const { name, colour } = normalizeAreaInput(input);
  if (name.length === 0) throw new ApiError(400, "name is required");
  await assertAreaNameAvailable(name);
  const result = await db
    .prepare("INSERT INTO areas (name, colour) VALUES (?, ?)")
    .bind(name, colour)
    .run();
  return (await getAreaById(Number(result.lastInsertRowid)))!;
}

export async function updateAreaRecord(
  id: number,
  input: { name: string; colour: string },
): Promise<AreaRecord> {
  const db = await getDb();
  const existing = await getAreaById(id);
  if (!existing) throw new ApiError(404, "Area not found");
  const { name, colour } = normalizeAreaInput(input);
  if (name.length === 0) throw new ApiError(400, "name is required");
  await assertAreaNameAvailable(name, id);
  await db
    .prepare("UPDATE areas SET name = ?, colour = ? WHERE id = ?")
    .bind(name, colour, id)
    .run();
  return (await getAreaById(id))!;
}

export async function deleteAreaRecord(
  id: number,
  replacementAreaId?: number,
): Promise<DeleteAreaResult> {
  const db = await getDb();
  const existing = await getAreaById(id);
  if (!existing) throw new ApiError(404, "Area not found");

  const countRow = await db.prepare("SELECT COUNT(*) AS count FROM areas").first<Row>();
  if (Number(countRow?.count ?? 0) <= 1) {
    throw new ApiError(409, "At least one area must remain; cannot delete the last remaining area");
  }

  if (replacementAreaId !== undefined) {
    if (!Number.isInteger(replacementAreaId) || replacementAreaId <= 0) {
      throw new ApiError(400, "replacementAreaId must be a positive integer");
    }
    if (replacementAreaId === id) {
      throw new ApiError(400, "Replacement area must be different from the area being deleted");
    }
    const replacement = await getAreaById(replacementAreaId);
    if (!replacement) throw new ApiError(404, "Replacement area not found");
  }

  const moved = {
    staffCount: 0,
    shiftCount: 0,
    clockSessionCount: 0,
    timesheetEntryCount: 0,
  };
  const tables: Array<{ key: keyof typeof moved; table: string }> = [
    { key: "staffCount", table: "employee_profiles" },
    { key: "shiftCount", table: "shifts" },
    { key: "clockSessionCount", table: "clock_sessions" },
    { key: "timesheetEntryCount", table: "timesheet_entries" },
  ];
  for (const entry of tables) {
    const row = await db
      .prepare(`SELECT COUNT(*) AS count FROM ${entry.table} WHERE area_id = ?`)
      .bind(id)
      .first<Row>();
    moved[entry.key] = Number(row?.count ?? 0);
  }
  const inUse =
    moved.staffCount + moved.shiftCount + moved.clockSessionCount + moved.timesheetEntryCount > 0;
  if (inUse && replacementAreaId === undefined) {
    throw new ApiError(
      409,
      "Area is in use; choose a replacement area before deleting it",
    );
  }

  const statements: SqlStatement[] = [];
  if (replacementAreaId !== undefined) {
    for (const entry of tables) {
      statements.push(
        db
          .prepare(`UPDATE ${entry.table} SET area_id = ? WHERE area_id = ?`)
          .bind(replacementAreaId, id),
      );
    }
  }
  statements.push(
    db.prepare("DELETE FROM week_template_slots WHERE area_id = ?").bind(id),
  );
  statements.push(db.prepare("DELETE FROM areas WHERE id = ?").bind(id));
  await db.batch(statements);

  return {
    ok: true,
    deletedAreaId: id,
    replacementAreaId: replacementAreaId ?? null,
    moved,
  };
}
