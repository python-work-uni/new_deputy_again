import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./password";

export const SEED_PASSWORD = "demo1234";

interface SeedEmployee {
  firstName: string;
  lastName: string;
  preferredName: string;
  email: string;
  phone: string;
  employmentType: "full-time" | "part-time" | "casual";
  startDate: string;
  location: "Kestrel Pavilion" | "North Quay";
  area: "Floor Lead" | "Guest Desk" | "Reception" | "Kitchen";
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
    location: "Kestrel Pavilion",
    area: "Floor Lead",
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
    location: "Kestrel Pavilion",
    area: "Floor Lead",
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
    location: "Kestrel Pavilion",
    area: "Guest Desk",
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
    location: "Kestrel Pavilion",
    area: "Guest Desk",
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
    location: "North Quay",
    area: "Guest Desk",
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
    location: "Kestrel Pavilion",
    area: "Reception",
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
    location: "North Quay",
    area: "Kitchen",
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
    location: "North Quay",
    area: "Kitchen",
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
    location: "Kestrel Pavilion",
    area: "Floor Lead",
    hourlyRateCents: 3300,
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    role: "employee",
  },
];

const SEED_LOCATIONS = [
  { id: 1, name: "Kestrel Pavilion", address: "1 Harbour Esplanade", state: "NSW" },
  { id: 2, name: "North Quay", address: "8 North Quay", state: "NSW" },
] as const;

const SEED_AREAS = [
  { id: 1, name: "Floor Lead", colour: "#40406d" },
  { id: 2, name: "Guest Desk", colour: "#1f77bc" },
  { id: 3, name: "Reception", colour: "#108f6e" },
  { id: 4, name: "Kitchen", colour: "#ba4993" },
] as const;

/** Seed the single-business baseline if the database has not been seeded yet. Idempotent. */
export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM business").get() as { count: number } | undefined;
  if (existing && Number(existing.count) > 0) return;

  db.exec("BEGIN IMMEDIATE");
  try {
    const now = "2026-12-24T00:00:00.000Z";
    db.prepare(
      "INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)",
    ).run("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday");

    const insertLocation = db.prepare("INSERT INTO locations (id, name, address, state) VALUES (?, ?, ?, ?)");
    for (const location of SEED_LOCATIONS) {
      insertLocation.run(location.id, location.name, location.address, location.state);
    }

    const insertArea = db.prepare("INSERT INTO areas (id, name, colour) VALUES (?, ?, ?)");
    for (const area of SEED_AREAS) {
      insertArea.run(area.id, area.name, area.colour);
    }

    const insertUser = db.prepare(
      `INSERT INTO users (email, password_hash, role, active, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`,
    );
    const insertProfile = db.prepare(
      `INSERT INTO employee_profiles (
         user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const locationIds = new Map(SEED_LOCATIONS.map((location) => [location.name, location.id]));
    const areaIds = new Map(SEED_AREAS.map((area) => [area.name, area.id]));

    for (const person of SEED_STAFF) {
      const result = insertUser.run(
        person.email,
        hashPassword(SEED_PASSWORD),
        person.role,
        now,
        now,
      );
      const userId = Number(result.lastInsertRowid);
      insertProfile.run(
        userId,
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
      );
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
