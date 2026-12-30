import { hashPassword } from "./password";
import type { SqlDatabase, SqlStatement } from "./sql";
import { DEFAULT_WEEK_TEMPLATE_SLOTS } from "./week-template-defaults";

const SCRYPT_HASH_PATTERN = /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface BootstrapManagerResult {
  created: true;
  userId: number;
  email: string;
  role: "manager";
}

function readRequiredString(
  env: Record<string, string | undefined>,
  name: string,
  fallback?: string,
): string {
  const raw = env[name];
  if (typeof raw === "string" && raw.trim().length > 0) return raw.trim();
  if (fallback !== undefined) return fallback;
  throw new Error(`Bootstrap environment variable ${name} is required`);
}

function resolveManagerPasswordHash(env: Record<string, string | undefined>): string {
  const plaintext = env.BOOTSTRAP_MANAGER_PASSWORD;
  const precomputed = env.BOOTSTRAP_MANAGER_PASSWORD_HASH;
  const hasPlaintext = typeof plaintext === "string" && plaintext.length > 0;
  const hasHash = typeof precomputed === "string" && precomputed.length > 0;

  if (hasPlaintext && hasHash) {
    throw new Error(
      "Bootstrap configuration is invalid: provide exactly one of BOOTSTRAP_MANAGER_PASSWORD or BOOTSTRAP_MANAGER_PASSWORD_HASH",
    );
  }
  if (!hasPlaintext && !hasHash) {
    throw new Error(
      "Bootstrap configuration is invalid: BOOTSTRAP_MANAGER_PASSWORD or BOOTSTRAP_MANAGER_PASSWORD_HASH is required",
    );
  }
  if (hasPlaintext) {
    if (plaintext.length < 8 || plaintext.trim().length === 0) {
      throw new Error(
        "Bootstrap configuration is invalid: BOOTSTRAP_MANAGER_PASSWORD must be at least 8 characters",
      );
    }
    return hashPassword(plaintext);
  }
  const hash = String(precomputed).trim();
  if (!SCRYPT_HASH_PATTERN.test(hash)) {
    throw new Error(
      "Bootstrap configuration is invalid: BOOTSTRAP_MANAGER_PASSWORD_HASH must be a valid scrypt hash",
    );
  }
  return hash;
}

export async function bootstrapProductionManager(
  db: SqlDatabase,
  env: Record<string, string | undefined>,
): Promise<BootstrapManagerResult> {
  const email = readRequiredString(env, "BOOTSTRAP_MANAGER_EMAIL");
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error("Bootstrap configuration is invalid: BOOTSTRAP_MANAGER_EMAIL must be a valid email");
  }
  const passwordHash = resolveManagerPasswordHash(env);
  const firstName = readRequiredString(env, "BOOTSTRAP_MANAGER_FIRST_NAME", "Manager");
  const lastName = readRequiredString(env, "BOOTSTRAP_MANAGER_LAST_NAME", "Account");
  const preferredName = readRequiredString(
    env,
    "BOOTSTRAP_MANAGER_PREFERRED_NAME",
    firstName,
  );
  const phone = typeof env.BOOTSTRAP_MANAGER_PHONE === "string" ? env.BOOTSTRAP_MANAGER_PHONE.trim() : "";

  const existingManager = await db
    .prepare("SELECT id FROM users WHERE role = 'manager' LIMIT 1")
    .first<{ id: number }>();
  if (existingManager) {
    throw new Error(
      "Bootstrap refused: a manager account already exists; production bootstrap refuses a second or existing manager",
    );
  }
  const existingEmail = await db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?) LIMIT 1")
    .bind(email)
    .first<{ id: number }>();
  if (existingEmail) {
    throw new Error(
      "Bootstrap refused: a user with this BOOTSTRAP_MANAGER_EMAIL already exists",
    );
  }

  const businessRow = await db
    .prepare("SELECT COUNT(*) AS count FROM business")
    .first<{ count: number }>();
  const hasBaseline = Boolean(businessRow && Number(businessRow.count) > 0);
  const now = new Date().toISOString();
  const startDate = now.slice(0, 10);
  const statements: SqlStatement[] = [];

  if (hasBaseline) {
    const existingLocation = await db
      .prepare("SELECT id FROM locations ORDER BY id ASC LIMIT 1")
      .first<{ id: number }>();
    if (!existingLocation) {
      statements.push(
        db
          .prepare("INSERT INTO locations (id, name, address, state) VALUES (?, ?, ?, ?)")
          .bind(1, "Digipark Sydney", "1 Harbour Esplanade", "NSW"),
      );
    }
  }

  if (!hasBaseline) {
    statements.push(
      db
        .prepare(
          "INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)",
        )
        .bind("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday"),
      db
        .prepare("INSERT INTO locations (id, name, address, state) VALUES (?, ?, ?, ?)")
        .bind(1, "Digipark Sydney", "1 Harbour Esplanade", "NSW"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(1, "Manager/Supervisor", "#40406d"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(2, "Retail", "#ba4993"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(3, "Birthday Party", "#d97706"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(4, "Reception and 7D Cinema", "#108f6e"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(5, "Guest Experience", "#1f77bc"),
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(6, "7D", "#7c3aed"),
      db
        .prepare(
          `INSERT INTO pay_categories (
             id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
             created_at, updated_at
           ) VALUES (1, 'Casual', 3305, 4600, 7200, ?, ?)`,
        )
        .bind(now, now),
      db
        .prepare(
          `INSERT INTO pay_categories (
             id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
             created_at, updated_at
           ) VALUES (2, 'Part-time(Employees)', 0, 0, 0, ?, ?)`,
        )
        .bind(now, now),
      db
        .prepare(
          `INSERT INTO pay_categories (
             id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
             created_at, updated_at
           ) VALUES (3, 'Part-time(Managers)', 0, 0, 0, ?, ?)`,
        )
        .bind(now, now),
    );
    for (let index = 0; index < DEFAULT_WEEK_TEMPLATE_SLOTS.length; index += 1) {
      const slot = DEFAULT_WEEK_TEMPLATE_SLOTS[index];
      statements.push(
        db
          .prepare(
            `INSERT INTO week_template_slots (
               id, area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            index + 1,
            index + 1,
            slot.startTime,
            slot.endTime,
            slot.breakMinutes,
            slot.activeDaysBits,
            now,
            now,
          ),
      );
    }
  }

  const userIndex = statements.length;
  statements.push(
    db
      .prepare(
        `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
         VALUES (?, ?, 'manager', 1, ?, ?)`,
      )
      .bind(email, passwordHash, now, now),
    db
      .prepare(
        `INSERT INTO employee_profiles (
           user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
           primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
         ) VALUES (
           (SELECT id FROM users WHERE lower(email) = lower(?)),
           ?, ?, ?, ?, 'full-time', ?, 1, 1, 0, 20, 10
         )`,
      )
      .bind(email, firstName, lastName, preferredName, phone, startDate),
  );

  const results = await db.batch(statements);
  const inserted = results[userIndex];
  const userId = Number(inserted?.lastInsertRowid ?? 0);
  if (!Number.isFinite(userId) || userId <= 0) {
    const row = await db
      .prepare("SELECT id FROM users WHERE lower(email) = lower(?)")
      .bind(email)
      .first<{ id: number }>();
    if (!row) throw new Error("Bootstrap failed: manager account was not created");
    return { created: true, userId: Number(row.id), email, role: "manager" };
  }
  return { created: true, userId, email, role: "manager" };
}
