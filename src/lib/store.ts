import type { SQLOutputValue } from "node:sqlite";
import { getDb, withTransaction } from "./db";
import { hashPassword } from "./password";
import type { EmploymentTypeValue, RoleValue, WeekStartValue } from "./validation";

export const DEFAULT_STAFF_PASSWORD = "demo1234";

type Row = Record<string, SQLOutputValue>;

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
         p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days
  FROM users u
  JOIN employee_profiles p ON p.user_id = u.id
`;

function mapStaffRow(row: Row): StaffRecord {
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
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function listStaff(filters: StaffFilters = {}): StaffRecord[] {
  const db = getDb();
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
  const rows = db.prepare(`${STAFF_SELECT} ${where} ORDER BY u.id ASC`).all(...params) as Row[];
  return rows.map(mapStaffRow);
}

export function getStaffById(id: number): StaffRecord | null {
  const row = getDb().prepare(`${STAFF_SELECT} WHERE u.id = ?`).get(id) as Row | undefined;
  return row ? mapStaffRow(row) : null;
}

export function getAuthUserByEmail(email: string): AuthUserRow | null {
  const row = getDb()
    .prepare("SELECT id, email, password_hash, role, active FROM users WHERE lower(email) = lower(?)")
    .get(email) as Row | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: String(row.role) as RoleValue,
    active: Number(row.active) === 1,
  };
}

export function getAuthUserById(id: number): AuthUserRow | null {
  const row = getDb()
    .prepare("SELECT id, email, password_hash, role, active FROM users WHERE id = ?")
    .get(id) as Row | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: String(row.role) as RoleValue,
    active: Number(row.active) === 1,
  };
}

export function countOtherActiveManagers(excludeUserId: number): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'manager' AND active = 1 AND id != ?")
    .get(excludeUserId) as Row;
  return Number(row.count);
}

export function emailBelongsToOtherUser(email: string, excludeUserId?: number): boolean {
  const row =
    excludeUserId === undefined
      ? (getDb().prepare("SELECT id FROM users WHERE lower(email) = lower(?)").get(email) as Row | undefined)
      : (getDb()
          .prepare("SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?")
          .get(email, excludeUserId) as Row | undefined);
  return Boolean(row);
}

export function locationExists(id: number): boolean {
  return Boolean(getDb().prepare("SELECT id FROM locations WHERE id = ?").get(id));
}

export function areaExists(id: number): boolean {
  return Boolean(getDb().prepare("SELECT id FROM areas WHERE id = ?").get(id));
}

export function createStaffRecord(input: StaffWriteInput): StaffRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(DEFAULT_STAFF_PASSWORD);
  const id = withTransaction(db, () => {
    const userResult = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(input.email, passwordHash, input.role, input.active ? 1 : 0, now, now);
    const userId = Number(userResult.lastInsertRowid);
    db.prepare(
      `INSERT INTO employee_profiles (
         user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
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
    );
    return userId;
  });
  return getStaffById(id)!;
}

export function updateStaffRecord(id: number, input: StaffWriteInput): StaffRecord {
  const db = getDb();
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare(
      `UPDATE users SET email = ?, role = ?, active = ?, updated_at = ? WHERE id = ?`,
    ).run(input.email, input.role, input.active ? 1 : 0, now, id);
    db.prepare(
      `UPDATE employee_profiles SET
         first_name = ?, last_name = ?, preferred_name = ?, phone = ?, employment_type = ?,
         start_date = ?, primary_location_id = ?, area_id = ?, hourly_rate_cents = ?,
         annual_leave_days = ?, sick_leave_days = ?
       WHERE user_id = ?`,
    ).run(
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
      id,
    );
    if (!input.active) {
      db.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(now, id);
    }
  });
  return getStaffById(id)!;
}

export function updateProfileFields(userId: number, preferredName: string, phone: string): StaffRecord {
  getDb()
    .prepare("UPDATE employee_profiles SET preferred_name = ?, phone = ? WHERE user_id = ?")
    .run(preferredName, phone, userId);
  return getStaffById(userId)!;
}

export function updatePasswordHash(userId: number, passwordHash: string): void {
  getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(passwordHash, new Date().toISOString(), userId);
}

export function getBusinessSettings(): BusinessSettings {
  const row = getDb()
    .prepare("SELECT name, timezone, currency, week_start FROM business WHERE id = 1")
    .get() as Row | undefined;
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

export function updateBusinessSettings(settings: BusinessSettings): BusinessSettings {
  getDb()
    .prepare("UPDATE business SET name = ?, timezone = ?, currency = ?, week_start = ? WHERE id = 1")
    .run(settings.businessName, settings.timezone, settings.currency, settings.weekStart);
  return getBusinessSettings();
}

export function listLocations(): LocationRecord[] {
  const rows = getDb().prepare("SELECT id, name, address, state FROM locations ORDER BY id ASC").all() as Row[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    address: String(row.address ?? ""),
    state: String(row.state ?? ""),
  }));
}

export function getLocationById(id: number): LocationRecord | null {
  const row = getDb().prepare("SELECT id, name, address, state FROM locations WHERE id = ?").get(id) as Row | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    address: String(row.address ?? ""),
    state: String(row.state ?? ""),
  };
}

export function createLocation(input: { name: string; address: string; state: string }): LocationRecord {
  const result = getDb()
    .prepare("INSERT INTO locations (name, address, state) VALUES (?, ?, ?)")
    .run(input.name, input.address, input.state);
  return getLocationById(Number(result.lastInsertRowid))!;
}

export function updateLocationRecord(
  id: number,
  input: { name: string; address: string; state: string },
): LocationRecord {
  getDb()
    .prepare("UPDATE locations SET name = ?, address = ?, state = ? WHERE id = ?")
    .run(input.name, input.address, input.state, id);
  return getLocationById(id)!;
}

export function deleteLocationRecord(id: number): "deleted" | "not_found" | "in_use" {
  const db = getDb();
  return withTransaction(db, () => {
    const exists = db.prepare("SELECT id FROM locations WHERE id = ?").get(id);
    if (!exists) return "not_found";
    const refs = db
      .prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE primary_location_id = ?")
      .get(id) as Row;
    if (Number(refs.count) > 0) return "in_use";
    db.prepare("DELETE FROM locations WHERE id = ?").run(id);
    return "deleted";
  });
}

export function listAreas(): AreaRecord[] {
  const rows = getDb().prepare("SELECT id, name, colour FROM areas ORDER BY id ASC").all() as Row[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    colour: String(row.colour),
  }));
}

export function getAreaById(id: number): AreaRecord | null {
  const row = getDb().prepare("SELECT id, name, colour FROM areas WHERE id = ?").get(id) as Row | undefined;
  if (!row) return null;
  return { id: Number(row.id), name: String(row.name), colour: String(row.colour) };
}

export function createArea(input: { name: string; colour: string }): AreaRecord {
  const result = getDb()
    .prepare("INSERT INTO areas (name, colour) VALUES (?, ?)")
    .run(input.name, input.colour);
  return getAreaById(Number(result.lastInsertRowid))!;
}

export function updateAreaRecord(id: number, input: { name: string; colour: string }): AreaRecord {
  getDb().prepare("UPDATE areas SET name = ?, colour = ? WHERE id = ?").run(input.name, input.colour, id);
  return getAreaById(id)!;
}

export function deleteAreaRecord(id: number): "deleted" | "not_found" | "in_use" {
  const db = getDb();
  return withTransaction(db, () => {
    const exists = db.prepare("SELECT id FROM areas WHERE id = ?").get(id);
    if (!exists) return "not_found";
    const refs = db
      .prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE area_id = ?")
      .get(id) as Row;
    if (Number(refs.count) > 0) return "in_use";
    db.prepare("DELETE FROM areas WHERE id = ?").run(id);
    return "deleted";
  });
}
