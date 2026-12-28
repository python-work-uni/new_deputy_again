import { hashPassword } from "./password";
import type { SqlDatabase, SqlStatement } from "./sql";

export const PROVISION_STAFF_PASSWORD = "Demo1234";

export type ProvisionStaffRole = "manager" | "employee";
export type ProvisionStaffEmploymentType = "full-time" | "part-time" | "casual";

export interface ProvisionStaffManifestEntry {
  email: string;
  firstName: string;
  lastName: string;
  preferredName: string;
  role: ProvisionStaffRole;
  active: boolean;
  employmentType: ProvisionStaffEmploymentType;
  location: string;
  area: string;
  hourlyRateCents: number;
  annualLeaveDays: number;
  sickLeaveDays: number;
  startDate: string;
  reuseFromEmail: string | null;
}

export const PROVISION_STAFF_MANIFEST: ProvisionStaffManifestEntry[] = [
  {
    email: "digipark@digipark.com.au",
    firstName: "DigiPark",
    lastName: "",
    preferredName: "DigiPark",
    role: "manager",
    active: true,
    employmentType: "full-time",
    location: "Kestrel Pavilion",
    area: "Manager/Supervisor",
    hourlyRateCents: 0,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    startDate: "2026-12-25",
    reuseFromEmail: "manager01@digipark.com.au",
  },
  {
    email: "elizabeth@digipark.com.au",
    firstName: "Elizabeth",
    lastName: "Petrova",
    preferredName: "Elizabeth",
    role: "manager",
    active: true,
    employmentType: "full-time",
    location: "Kestrel Pavilion",
    area: "Manager/Supervisor",
    hourlyRateCents: 0,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "jing@digipark.com.au",
    firstName: "Jing",
    lastName: "",
    preferredName: "Jing",
    role: "manager",
    active: true,
    employmentType: "full-time",
    location: "Kestrel Pavilion",
    area: "Manager/Supervisor",
    hourlyRateCents: 0,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "mark@digipark.com.au",
    firstName: "Mark",
    lastName: "",
    preferredName: "Mark",
    role: "manager",
    active: true,
    employmentType: "full-time",
    location: "Kestrel Pavilion",
    area: "Manager/Supervisor",
    hourlyRateCents: 0,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "vincent@digipark.com.au",
    firstName: "Vincent",
    lastName: "",
    preferredName: "Vincent",
    role: "manager",
    active: true,
    employmentType: "full-time",
    location: "Kestrel Pavilion",
    area: "Manager/Supervisor",
    hourlyRateCents: 0,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "aneeza@digipark.com.au",
    firstName: "Aneeza",
    lastName: "Jhulia Sanchez Gutierrez",
    preferredName: "Aneeza",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "ashley@digipark.com.au",
    firstName: "Ashley",
    lastName: "Nie",
    preferredName: "Ashley",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "charleigh@digipark.com.au",
    firstName: "Charleigh",
    lastName: "Brennan",
    preferredName: "Charleigh",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "ching@digipark.com.au",
    firstName: "Ching",
    lastName: "Yan Wong",
    preferredName: "Ching",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "daniel@digipark.com.au",
    firstName: "Daniel",
    lastName: "Jessup",
    preferredName: "Daniel",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "elle@digipark.com.au",
    firstName: "Elle",
    lastName: "",
    preferredName: "Elle",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "gevin@digipark.com.au",
    firstName: "Gevin",
    lastName: "Chithiraanjan",
    preferredName: "Gevin",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "jessica@digipark.com.au",
    firstName: "Jessica",
    lastName: "Near",
    preferredName: "Jessica",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "kashan@digipark.com.au",
    firstName: "Kashan",
    lastName: "Ali",
    preferredName: "Kashan",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "khushi@digipark.com.au",
    firstName: "Khushi",
    lastName: "Bhandari",
    preferredName: "Khushi",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "nina@digipark.com.au",
    firstName: "Nina",
    lastName: "Ng",
    preferredName: "Nina",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "nycie@digipark.com.au",
    firstName: "Nycie",
    lastName: "Gracia Dushime",
    preferredName: "Nycie",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "pau@digipark.com.au",
    firstName: "Pau",
    lastName: "Matabang",
    preferredName: "Pau",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "qingru@digipark.com.au",
    firstName: "Qingru",
    lastName: "Xu",
    preferredName: "Qingru",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "raksha@digipark.com.au",
    firstName: "Raksha",
    lastName: "",
    preferredName: "Raksha",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "rianna@digipark.com.au",
    firstName: "Rianna",
    lastName: "Pereira",
    preferredName: "Rianna",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "ryan@digipark.com.au",
    firstName: "Ryan",
    lastName: "Liang",
    preferredName: "Ryan",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 3305,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-21",
    reuseFromEmail: "ryan@digipark.com.au",
  },
  {
    email: "suhaina@digipark.com.au",
    firstName: "Suhaina",
    lastName: "",
    preferredName: "Suhaina",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
  {
    email: "zyra@digipark.com.au",
    firstName: "Zyra",
    lastName: "",
    preferredName: "Zyra",
    role: "employee",
    active: true,
    employmentType: "casual",
    location: "Kestrel Pavilion",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 0,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    startDate: "2026-12-27",
    reuseFromEmail: null,
  },
];

export interface ProvisionStaffAccountSummary {
  userId: number;
  email: string;
  role: ProvisionStaffRole;
}

export interface ProvisionStaffResult {
  total: number;
  managers: number;
  employees: number;
  created: number;
  reused: number;
  accounts: ProvisionStaffAccountSummary[];
}

type Row = Record<string, unknown>;

const REQUIRED_LOCATIONS = ["Kestrel Pavilion", "North Quay"];
const REQUIRED_AREAS = [
  "Manager/Supervisor",
  "Retail",
  "Birthday Party",
  "Reception and 7D Cinema",
  "Guest Experience",
  "7D",
];
const MANAGER_BASELINE_EMAIL = "manager01@digipark.com.au";
const RYAN_BASELINE_EMAIL = "ryan@digipark.com.au";

function rowHasProfile(row: Row): boolean {
  return row.profile_user_id !== null && row.profile_user_id !== undefined;
}

async function preflightBaseline(
  db: SqlDatabase,
): Promise<{ managerUserId: number; ryanUserId: number; locationIds: Map<string, number>; areaIds: Map<string, number> }> {
  const business = await db
    .prepare("SELECT name FROM business WHERE id = 1")
    .first<{ name?: unknown }>();
  if (!business || String(business.name ?? "") !== "Kestrel Pavilion") {
    throw new Error(
      "Provision refused: baseline business must be Kestrel Pavilion before provisioning",
    );
  }

  const locationRows = await db
    .prepare("SELECT id, name FROM locations ORDER BY id")
    .all<{ id: number; name: string }>();
  const locationIds = new Map<string, number>();
  for (const row of locationRows) {
    locationIds.set(String(row.name), Number(row.id));
  }
  for (const name of REQUIRED_LOCATIONS) {
    if (!locationIds.has(name)) {
      throw new Error(`Provision refused: baseline location ${name} is missing`);
    }
  }

  const areaRows = await db
    .prepare("SELECT id, name FROM areas ORDER BY id")
    .all<{ id: number; name: string }>();
  const areaIds = new Map<string, number>();
  for (const row of areaRows) {
    areaIds.set(String(row.name), Number(row.id));
  }
  for (const name of REQUIRED_AREAS) {
    if (!areaIds.has(name)) {
      throw new Error(`Provision refused: baseline area ${name} is missing`);
    }
  }

  const users = await db
    .prepare(
      `SELECT u.id, u.email, u.role, u.active,
              p.user_id AS profile_user_id, p.first_name, p.last_name, p.preferred_name,
              p.employment_type, p.start_date, p.hourly_rate_cents,
              p.annual_leave_days, p.sick_leave_days,
              l.name AS location_name, a.name AS area_name
       FROM users u
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       LEFT JOIN locations l ON l.id = p.primary_location_id
       LEFT JOIN areas a ON a.id = p.area_id
       ORDER BY u.id ASC`,
    )
    .all<Row>();

  if (users.length !== 2) {
    throw new Error(
      `Provision refused: baseline must contain exactly the two expected accounts (${MANAGER_BASELINE_EMAIL} and ${RYAN_BASELINE_EMAIL}); found ${users.length} existing user(s) or conflicting target emails`,
    );
  }

  const managerRow = users.find(
    (row) => String(row.email ?? "").toLowerCase() === MANAGER_BASELINE_EMAIL,
  );
  const ryanRow = users.find(
    (row) => String(row.email ?? "").toLowerCase() === RYAN_BASELINE_EMAIL,
  );
  if (!managerRow || !ryanRow) {
    throw new Error(
      `Provision refused: baseline must contain exactly ${MANAGER_BASELINE_EMAIL} and ${RYAN_BASELINE_EMAIL}; conflicting pre-existing target emails or unexpected accounts were found`,
    );
  }

  const managerBaselineOk =
    Number(managerRow.active) === 1 &&
    String(managerRow.role ?? "") === "manager" &&
    rowHasProfile(managerRow) &&
    String(managerRow.employment_type ?? "") === "full-time" &&
    String(managerRow.location_name ?? "") === "Kestrel Pavilion" &&
    String(managerRow.area_name ?? "") === "Manager/Supervisor" &&
    Number(managerRow.hourly_rate_cents) === 0 &&
    Number(managerRow.annual_leave_days) === 20 &&
    Number(managerRow.sick_leave_days) === 10 &&
    String(managerRow.start_date ?? "") === "2026-12-25";
  if (!managerBaselineOk) {
    throw new Error(
      `Provision refused: baseline manager account ${MANAGER_BASELINE_EMAIL} does not match the expected full-time Kestrel Pavilion Manager/Supervisor profile starting 2026-12-25 with 0 rate and 20/10 leave`,
    );
  }

  const ryanBaselineOk =
    Number(ryanRow.active) === 1 &&
    String(ryanRow.role ?? "") === "employee" &&
    rowHasProfile(ryanRow) &&
    String(ryanRow.first_name ?? "") === "Ryan" &&
    String(ryanRow.last_name ?? "") === "Liang" &&
    String(ryanRow.preferred_name ?? "") === "Ryan" &&
    String(ryanRow.employment_type ?? "") === "casual" &&
    String(ryanRow.location_name ?? "") === "Kestrel Pavilion" &&
    String(ryanRow.area_name ?? "") === "Reception and 7D Cinema" &&
    Number(ryanRow.hourly_rate_cents) === 3305 &&
    Number(ryanRow.annual_leave_days) === 0 &&
    Number(ryanRow.sick_leave_days) === 0 &&
    String(ryanRow.start_date ?? "") === "2026-12-21";
  if (!ryanBaselineOk) {
    throw new Error(
      `Provision refused: baseline ${RYAN_BASELINE_EMAIL} profile does not match the expected Ryan Liang casual Reception and 7D Cinema baseline`,
    );
  }

  return {
    managerUserId: Number(managerRow.id),
    ryanUserId: Number(ryanRow.id),
    locationIds,
    areaIds,
  };
}

/**
 * Deterministically provision the Board-approved 24 @digipark.com.au staff
 * accounts on top of the exact production baseline. Preflight is read-only;
 * all writes happen in one atomic batch and a second/conflicting run refuses
 * with no row changes. Never returns plaintext passwords or hashes.
 */
export async function provisionStaffAccounts(db: SqlDatabase): Promise<ProvisionStaffResult> {
  const { managerUserId, ryanUserId, locationIds, areaIds } = await preflightBaseline(db);

  const managerEntry = PROVISION_STAFF_MANIFEST.find(
    (row) => row.reuseFromEmail === MANAGER_BASELINE_EMAIL,
  );
  const ryanEntry = PROVISION_STAFF_MANIFEST.find(
    (row) => row.reuseFromEmail === RYAN_BASELINE_EMAIL,
  );
  if (!managerEntry || !ryanEntry) {
    throw new Error("Provision refused: manifest is missing a reused baseline account mapping");
  }

  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    db
      .prepare(
        `UPDATE users
            SET email = ?, password_hash = ?, role = ?, active = ?, updated_at = ?
          WHERE id = ?`,
      )
      .bind(
        managerEntry.email,
        hashPassword(PROVISION_STAFF_PASSWORD),
        managerEntry.role,
        managerEntry.active ? 1 : 0,
        now,
        managerUserId,
      ),
    db
      .prepare(
        `UPDATE employee_profiles
            SET first_name = ?, last_name = ?, preferred_name = ?
          WHERE user_id = ?`,
      )
      .bind(
        managerEntry.firstName,
        managerEntry.lastName,
        managerEntry.preferredName,
        managerUserId,
      ),
    db
      .prepare(
        `UPDATE users
            SET password_hash = ?, role = ?, active = ?, updated_at = ?
          WHERE id = ?`,
      )
      .bind(
        hashPassword(PROVISION_STAFF_PASSWORD),
        ryanEntry.role,
        ryanEntry.active ? 1 : 0,
        now,
        ryanUserId,
      ),
  ];

  let created = 0;
  for (const entry of PROVISION_STAFF_MANIFEST) {
    if (entry.reuseFromEmail !== null) continue;
    const locationId = locationIds.get(entry.location);
    const areaId = areaIds.get(entry.area);
    if (locationId === undefined || areaId === undefined) {
      throw new Error(
        `Provision refused: baseline location/area for ${entry.email} is missing`,
      );
    }
    statements.push(
      db
        .prepare(
          `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          entry.email,
          hashPassword(PROVISION_STAFF_PASSWORD),
          entry.role,
          entry.active ? 1 : 0,
          now,
          now,
        ),
      db
        .prepare(
          `INSERT INTO employee_profiles (
             user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
             primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
           ) VALUES (
             (SELECT id FROM users WHERE lower(email) = lower(?)),
             ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?
           )`,
        )
        .bind(
          entry.email,
          entry.firstName,
          entry.lastName,
          entry.preferredName,
          entry.employmentType,
          entry.startDate,
          locationId,
          areaId,
          entry.hourlyRateCents,
          entry.annualLeaveDays,
          entry.sickLeaveDays,
        ),
    );
    created += 1;
  }

  statements.push(
    db
      .prepare(
        "UPDATE sessions SET revoked_at = ? WHERE user_id IN (?, ?) AND revoked_at IS NULL",
      )
      .bind(now, managerUserId, ryanUserId),
  );

  await db.batch(statements);

  const accountRows = await db
    .prepare("SELECT id, email, role FROM users ORDER BY id ASC")
    .all<{ id: number; email: string; role: string }>();
  const accounts: ProvisionStaffAccountSummary[] = accountRows.map((row) => ({
    userId: Number(row.id),
    email: String(row.email),
    role: String(row.role) as ProvisionStaffRole,
  }));

  const total = PROVISION_STAFF_MANIFEST.length;
  const managers = PROVISION_STAFF_MANIFEST.filter((row) => row.role === "manager").length;
  const employees = PROVISION_STAFF_MANIFEST.filter((row) => row.role === "employee").length;
  const reused = total - created;

  return { total, managers, employees, created, reused, accounts };
}
