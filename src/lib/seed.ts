import { hashPassword } from "./password";
import type { SqlDatabase, SqlStatement } from "./sql";
import { DEFAULT_WEEK_TEMPLATE_SLOTS } from "./week-template-defaults";

export const SEED_PASSWORD = "demo1234";

interface SeedEmployee {
  firstName: string;
  lastName: string;
  preferredName: string;
  email: string;
  phone: string;
  employmentType: "full-time" | "part-time" | "casual";
  startDate: string;
  location: "Digipark Sydney";
  area: "Manager/Supervisor" | "Retail" | "Birthday Party" | "Reception and 7D Cinema" | "Guest Experience" | "7D";
  hourlyRateCents: number;
  annualLeaveDays: number;
  sickLeaveDays: number;
  role: "manager" | "employee";
}

const SEED_STAFF: SeedEmployee[] = [
  {
    firstName: "Maya",
    lastName: "Lin",
    preferredName: "Maya",
    email: "maya@kestrel.test",
    phone: "0400 100 001",
    employmentType: "full-time",
    startDate: "2024-01-15",
    location: "Digipark Sydney",
    area: "Manager/Supervisor",
    hourlyRateCents: 4500,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "manager",
  },
  {
    firstName: "Owen",
    lastName: "Patel",
    preferredName: "Owen",
    email: "owen@kestrel.test",
    phone: "0400 100 002",
    employmentType: "full-time",
    startDate: "2024-03-04",
    location: "Digipark Sydney",
    area: "Manager/Supervisor",
    hourlyRateCents: 3250,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
  {
    firstName: "Tessa",
    lastName: "Brooks",
    preferredName: "Tessa",
    email: "tessa@kestrel.test",
    phone: "0400 100 003",
    employmentType: "part-time",
    startDate: "2024-06-17",
    location: "Digipark Sydney",
    area: "Guest Experience",
    hourlyRateCents: 3000,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
  {
    firstName: "Liam",
    lastName: "Novak",
    preferredName: "Liam",
    email: "liam@kestrel.test",
    phone: "0400 100 004",
    employmentType: "casual",
    startDate: "2025-02-10",
    location: "Digipark Sydney",
    area: "Guest Experience",
    hourlyRateCents: 2950,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
  },
  {
    firstName: "Sora",
    lastName: "Chen",
    preferredName: "Sora",
    email: "sora@kestrel.test",
    phone: "0400 100 005",
    employmentType: "casual",
    startDate: "2025-05-19",
    location: "Digipark Sydney",
    area: "Guest Experience",
    hourlyRateCents: 2900,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
  },
  {
    firstName: "Nadia",
    lastName: "Reyes",
    preferredName: "Nadia",
    email: "nadia@kestrel.test",
    phone: "0400 100 006",
    employmentType: "part-time",
    startDate: "2024-09-02",
    location: "Digipark Sydney",
    area: "Reception and 7D Cinema",
    hourlyRateCents: 2850,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
  {
    firstName: "Rianna",
    lastName: "Pereira",
    preferredName: "Rianna",
    email: "rianna@kestrel.test",
    phone: "0400 100 007",
    employmentType: "casual",
    startDate: "2025-07-07",
    location: "Digipark Sydney",
    area: "Retail",
    hourlyRateCents: 2700,
    annualLeaveDays: 0,
    sickLeaveDays: 0,
    role: "employee",
  },
  {
    firstName: "Vincent",
    lastName: "Chen",
    preferredName: "Vincent",
    email: "vincent@kestrel.test",
    phone: "0400 100 008",
    employmentType: "full-time",
    startDate: "2024-04-22",
    location: "Digipark Sydney",
    area: "Retail",
    hourlyRateCents: 2800,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
  {
    firstName: "Elizabeth",
    lastName: "Petrova",
    preferredName: "Elizabeth",
    email: "elizabeth@kestrel.test",
    phone: "0400 100 009",
    employmentType: "full-time",
    startDate: "2024-02-05",
    location: "Digipark Sydney",
    area: "Manager/Supervisor",
    hourlyRateCents: 3300,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
];

const SEED_LOCATIONS = [
  { id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" },
] as const;

const SEED_AREAS = [
  { id: 1, name: "Manager/Supervisor", colour: "#40406d" },
  { id: 2, name: "Retail", colour: "#ba4993" },
  { id: 3, name: "Birthday Party", colour: "#d97706" },
  { id: 4, name: "Reception and 7D Cinema", colour: "#108f6e" },
  { id: 5, name: "Guest Experience", colour: "#1f77bc" },
  { id: 6, name: "7D", colour: "#7c3aed" },
] as const;

const SEED_PAY_CATEGORIES = [
  { id: 1, name: "Casual", normalRateCents: 3305, sundayRateCents: 4600, publicHolidayRateCents: 7200 },
  { id: 2, name: "Part-time(Employees)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
  { id: 3, name: "Part-time(Managers)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
] as const;

/** Seed the single-business baseline and Phase 5 team rows if not yet present. Idempotent. */
export async function seedDatabaseIfEmpty(db: SqlDatabase): Promise<void> {
  await seedBaselineIfEmpty(db);
  await seedPhase5TeamIfEmpty(db);
}

async function seedBaselineIfEmpty(db: SqlDatabase): Promise<void> {
  const existing = await db
    .prepare("SELECT COUNT(*) AS count FROM business")
    .first<{ count: number }>();
  if (existing && Number(existing.count) > 0) return;

  const now = "2026-12-24T00:00:00.000Z";
  const statements: SqlStatement[] = [];
  statements.push(
    db
      .prepare(
        "INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)",
      )
      .bind("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday"),
  );

  for (const location of SEED_LOCATIONS) {
    statements.push(
      db
        .prepare("INSERT INTO locations (id, name, address, state) VALUES (?, ?, ?, ?)")
        .bind(location.id, location.name, location.address, location.state),
    );
  }

  for (const area of SEED_AREAS) {
    statements.push(
      db
        .prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)")
        .bind(area.id, area.name, area.colour),
    );
  }

  for (const category of SEED_PAY_CATEGORIES) {
    statements.push(
      db
        .prepare(
          `INSERT INTO pay_categories (
             id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
             created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          category.id,
          category.name,
          category.normalRateCents,
          category.sundayRateCents,
          category.publicHolidayRateCents,
          now,
          now,
        ),
    );
  }

  const locationIds = new Map(SEED_LOCATIONS.map((location) => [location.name, location.id]));
  const areaIds = new Map<string, number>(
    SEED_AREAS.map((area): [string, number] => [area.name, area.id]),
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
          areaIds.get(slot.areaName)!,
          slot.startTime,
          slot.endTime,
          slot.breakMinutes,
          slot.activeDaysBits,
          now,
          now,
        ),
    );
  }

  for (const person of SEED_STAFF) {
    statements.push(
      db
        .prepare(
          `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
           VALUES (?, ?, ?, 1, ?, ?)`,
        )
        .bind(person.email, hashPassword(SEED_PASSWORD), person.role, now, now),
    );
    statements.push(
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
          person.email,
          person.firstName,
          person.lastName,
          person.preferredName,
          person.phone,
          person.employmentType,
          person.startDate,
          locationIds.get(person.location)!,
          areaIds.get(person.area)!,
          person.hourlyRateCents,
          person.annualLeaveDays,
          person.sickLeaveDays,
        ),
    );
  }

  await db.batch(statements);
}

/** Deterministic Phase 5 team/news seed; runs once when the Phase 5 tables are empty. */
async function seedPhase5TeamIfEmpty(db: SqlDatabase): Promise<void> {
  const existing = await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM news_posts) +
         (SELECT COUNT(*) FROM channels) +
         (SELECT COUNT(*) FROM conversations) +
         (SELECT COUNT(*) FROM messages) AS count`,
    )
    .first<{ count: number }>();
  if (existing && Number(existing.count) > 0) return;

  const seedTs = "2026-12-24T00:00:00.000Z";
  const statements: SqlStatement[] = [
    db
      .prepare(
        `INSERT INTO news_posts (id, title, body, author_id, created_at, updated_at)
         VALUES (1, ?, ?, 1, ?, ?)`,
      )
      .bind(
        "Welcome to the Kestrel Pavilion team hub",
        "Share updates, announcements and team news here. Say hello in the Team channel.",
        seedTs,
        seedTs,
      ),
    db
      .prepare(
        `INSERT INTO channels (id, name, created_by, created_at, updated_at)
         VALUES (1, 'Team', 1, ?, ?)`,
      )
      .bind(seedTs, seedTs),
    db
      .prepare(
        `INSERT INTO conversations (id, type, user_low_id, user_high_id, created_at, updated_at)
         VALUES (1, 'direct', 1, 2, ?, ?)`,
      )
      .bind(seedTs, seedTs),
    db.prepare(
      `INSERT INTO conversation_participants (conversation_id, user_id) VALUES (1, 1), (1, 2)`,
    ),
    db.prepare(
      `INSERT INTO messages (id, channel_id, conversation_id, author_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        1,
        1,
        null,
        1,
        "Welcome to the Team channel — share shift notes and updates here.",
        "2026-12-24T00:00:01.000Z",
        "2026-12-24T00:00:01.000Z",
      ),
    db.prepare(
      `INSERT INTO messages (id, channel_id, conversation_id, author_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        2,
        1,
        null,
        2,
        "Thanks Maya — ready for the weekend roster.",
        "2026-12-24T00:00:02.000Z",
        "2026-12-24T00:00:02.000Z",
      ),
    db.prepare(
      `INSERT INTO messages (id, channel_id, conversation_id, author_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        3,
        null,
        1,
        2,
        "Hi Maya, can you confirm my Friday shift?",
        "2026-12-24T00:00:03.000Z",
        "2026-12-24T00:00:03.000Z",
      ),
    db.prepare(
      `INSERT INTO messages (id, channel_id, conversation_id, author_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        4,
        null,
        1,
        1,
        "Confirmed — see you Friday at 9:00 am.",
        "2026-12-24T00:00:04.000Z",
        "2026-12-24T00:00:04.000Z",
      ),
  ];

  await db.batch(statements);
}
